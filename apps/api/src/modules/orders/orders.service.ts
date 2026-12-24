import { randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { OrderRequest, OrderStatus as PrismaOrderStatus, Prisma } from '@prisma/client';
import {
  canTransition,
  formatOrderCode,
  toLocale,
  type DeliveryMethod,
  type Locale,
  type OrderDto,
  type OrderItemSnapshot,
  type OrderStatus,
} from '@mermok/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { TemplateName } from '../notifications/email-templates';
import { SettingsService } from '../content/settings.service';
import { CartService, type CartWithItems } from '../cart/cart.service';
import { PricingService } from '../cart/pricing.service';
import type { CheckoutRequestDto } from '../cart/cart.dto';
import { RevalidateService } from '../seo/revalidate.service';

const STATUS_EMAIL: Partial<Record<OrderStatus, TemplateName>> = {
  CONFIRMED: 'orderConfirmed',
  AWAITING_PAYMENT: 'orderAwaitingPayment',
  PAID: 'orderPaid',
  SHIPPED: 'orderShipped',
  COMPLETED: 'orderCompleted',
  CANCELLED: 'orderCancelled',
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cart: CartService,
    private readonly pricing: PricingService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationsService,
    private readonly revalidate: RevalidateService,
  ) {}

  /** Stock changed through an order: refresh the cached product pages, otherwise they show the old stock for minutes. */
  private refreshStock(items: Array<{ productId: string }>) {
    this.revalidate.trigger(['products', ...new Set(items.map((i) => `product:${i.productId}`))]);
  }

  toDto(o: OrderRequest): OrderDto {
    return {
      id: o.id,
      number: o.number,
      status: o.status as OrderStatus,
      email: o.email,
      totalCents: o.totalCents,
      subtotalCents: o.subtotalCents,
      shippingCents: o.shippingCents,
      giftWrapCents: o.giftWrapCents,
      vatIncludedCents: o.vatIncludedCents,
      deliveryMethod: o.deliveryMethod as DeliveryMethod,
      createdAt: o.createdAt.toISOString(),
      locale: toLocale(o.locale),
      trackingNo: o.trackingNo,
      note: o.note,
      items: o.items as unknown as OrderItemSnapshot[],
      shippingAddress: o.shippingAddress as Record<string, string>,
      billingAddress: (o.billingAddress as Record<string, string> | null) ?? null,
    };
  }

  /** Random public order code (not sequential, so order numbers reveal nothing and cannot be guessed). */
  private async nextNumber(tx: Prisma.TransactionClient) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = formatOrderCode(randomBytes(16));
      const taken = await tx.orderRequest.findUnique({ where: { number: code }, select: { id: true } });
      if (!taken) return code;
    }
    throw new Error('Could not allocate an order code');
  }

  /** Turns the server-side cart into an order request (FR-30). Prices are recomputed here. */
  async createFromCart(cart: CartWithItems | null, dto: CheckoutRequestDto, customerId?: string) {
    if (!cart || cart.items.length === 0) throw new BadRequestException('errors.cartEmpty');
    const locale = toLocale(dto.locale);
    const s = await this.settings.all();
    const resolved = cart.items.map((i) => this.cart.resolveLine(i, locale));
    for (const r of resolved) {
      if (r.item.product.status !== 'PUBLISHED' || r.item.quantity > r.stock) {
        throw new BadRequestException('errors.outOfStock');
      }
    }
    const lines = resolved.map((r) => ({ unitPriceCents: r.unitPriceCents, quantity: r.item.quantity }));
    const totals = this.pricing.totals(lines, dto.deliveryMethod, !!dto.giftWrap, s);
    const items: OrderItemSnapshot[] = resolved.map((r) => ({
      productId: r.item.productId,
      variantIds: r.item.variantIds,
      slug: r.slug,
      sku: r.sku,
      name: r.name,
      variantLabel: r.variantLabel,
      quantity: r.item.quantity,
      unitPriceCents: r.unitPriceCents,
      imageUrl: null,
    }));
    const email = dto.email.toLowerCase();
    const customer =
      customerId ??
      (await this.prisma.customer.findUnique({ where: { email } }))?.id ??
      undefined;

    // business customers: company name is mandatory, the VAT ID is kept with the order
    const isBusiness = dto.customerType === 'BUSINESS';
    if (isBusiness && !dto.shippingAddress.company?.trim()) throw new BadRequestException('Company name is required for business customers');
    if (isBusiness && !dto.billingSameAsShipping && !dto.billingAddress?.company?.trim()) throw new BadRequestException('Company name is required for business customers');
    const business = isBusiness ? { customerType: 'BUSINESS', ...(dto.vatId?.trim() ? { vatId: dto.vatId.trim() } : {}) } : {};

    const order = await this.prisma.$transaction(async (tx) => {
      // reserve stock (released again on cancellation)
      for (const r of resolved) {
        const updated = await tx.product.updateMany({
          where: { id: r.item.productId, stock: { gte: r.item.quantity } },
          data: { stock: { decrement: r.item.quantity } },
        });
        if (updated.count === 0) throw new BadRequestException('errors.outOfStock');
        for (const vid of r.item.variantIds) {
          // same atomic check per option: two buyers cannot both take the last piece of a finish/size
          const v = await tx.variant.updateMany({
            where: { id: vid, stock: { gte: r.item.quantity } },
            data: { stock: { decrement: r.item.quantity } },
          });
          if (v.count === 0) throw new BadRequestException('errors.outOfStock');
        }
      }
      const number = await this.nextNumber(tx);
      const created = await tx.orderRequest.create({
        data: {
          number,
          customerId: customer,
          email,
          shippingAddress: { ...dto.shippingAddress, ...business } as unknown as Prisma.InputJsonValue,
          billingAddress: dto.billingSameAsShipping
            ? undefined
            : ({ ...dto.billingAddress, ...business } as unknown as Prisma.InputJsonValue),
          items: items as unknown as Prisma.InputJsonValue,
          subtotalCents: totals.subtotalCents,
          shippingCents: totals.shippingCents,
          giftWrapCents: totals.giftWrapCents,
          vatIncludedCents: totals.vatIncludedCents,
          totalCents: totals.totalCents,
          deliveryMethod: dto.deliveryMethod,
          giftWrap: !!dto.giftWrap,
          note: dto.note || null,
          locale,
          events: { create: { toStatus: 'NEW', note: 'Order request received' } },
        },
      });
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      return created;
    });
    this.refreshStock(resolved.map((r) => r.item));

    const data = this.emailData(order, s.bankDetails);
    await this.notifications.send('orderReceived', order.email, locale, data);
    await this.notifications.send(
      'orderNewShop',
      this.notifications.shopInbox,
      'de',
      { ...data, email: order.email },
      { replyTo: order.email }, // "Reply" in the shop mailbox answers the customer
    );
    return this.toDto(order);
  }

  emailData(o: OrderRequest, bankDetails?: string) {
    const addr = o.shippingAddress as Record<string, string>;
    return {
      number: o.number,
      createdAt: o.createdAt.toISOString(),
      items: o.items,
      subtotalCents: o.subtotalCents,
      shippingCents: o.shippingCents,
      giftWrapCents: o.giftWrapCents,
      vatIncludedCents: o.vatIncludedCents,
      totalCents: o.totalCents,
      trackingNo: o.trackingNo,
      note: o.note,
      customerName: `${addr.firstName ?? ''} ${addr.lastName ?? ''}`.trim(),
      bankDetails: bankDetails || undefined,
    };
  }

  async changeStatus(
    id: string,
    to: OrderStatus,
    userId: string | null,
    opts: { note?: string; trackingNo?: string; notify?: boolean } = {},
  ) {
    const order = await this.prisma.orderRequest.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('errors.notFound');
    const from = order.status as OrderStatus;
    if (!canTransition(from, to)) throw new BadRequestException('errors.invalidTransition');

    const updated = await this.prisma.$transaction(async (tx) => {
      if (to === 'CANCELLED') {
        // release reserved stock
        for (const item of order.items as unknown as OrderItemSnapshot[]) {
          await tx.product.updateMany({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
          for (const vid of item.variantIds ?? []) {
            await tx.variant.updateMany({ where: { id: vid }, data: { stock: { increment: item.quantity } } });
          }
        }
      }
      await tx.orderEvent.create({
        data: { orderId: id, fromStatus: from as PrismaOrderStatus, toStatus: to as PrismaOrderStatus, userId, note: opts.note },
      });
      return tx.orderRequest.update({
        where: { id },
        data: { status: to as PrismaOrderStatus, trackingNo: opts.trackingNo ?? order.trackingNo },
      });
    });
    if (to === 'CANCELLED') this.refreshStock(order.items as unknown as OrderItemSnapshot[]); // reserved stock is back

    const template = STATUS_EMAIL[to];
    if (template && opts.notify !== false) {
      const s = await this.settings.all();
      await this.notifications.send(template, updated.email, toLocale(updated.locale), this.emailData(updated, s.bankDetails));
    }
    return updated;
  }

  async forCustomer(customerId: string, email: string) {
    const orders = await this.prisma.orderRequest.findMany({
      where: { OR: [{ customerId }, { email }] },
      orderBy: { createdAt: 'desc' },
    });
    return orders.map((o) => this.toDto(o));
  }

  async byIdPublic(id: string) {
    const o = await this.prisma.orderRequest.findUnique({ where: { id } });
    if (!o) throw new NotFoundException('errors.notFound');
    // Only recent orders are visible by id (confirmation page).
    if (Date.now() - o.createdAt.getTime() > 7 * 24 * 3600 * 1000) throw new NotFoundException('errors.notFound');
    return this.toDto(o);
  }

  csv(orders: OrderRequest[]) {
    const head = ['number', 'createdAt', 'status', 'email', 'name', 'postalCode', 'city', 'items', 'subtotal', 'shipping', 'total', 'delivery', 'trackingNo'];
    // CSV/formula injection: a cell that starts with = + - @ (or tab/CR) would run as a formula in Excel
    const esc = (v: unknown) => {
      let t = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+(\.\d+)?$/.test(t)) t = `'${t}`;
      return `"${t.replace(/"/g, '""')}"`;
    };
    const rows = orders.map((o) => {
      const a = o.shippingAddress as Record<string, string>;
      const items = (o.items as unknown as OrderItemSnapshot[]).map((i) => `${i.quantity}x ${i.sku}`).join('; ');
      return [
        o.number,
        o.createdAt.toISOString(),
        o.status,
        o.email,
        `${a.firstName ?? ''} ${a.lastName ?? ''}`.trim(),
        a.postalCode,
        a.city,
        items,
        (o.subtotalCents / 100).toFixed(2),
        (o.shippingCents / 100).toFixed(2),
        (o.totalCents / 100).toFixed(2),
        o.deliveryMethod,
        o.trackingNo,
      ].map(esc).join(';');
    });
    return '﻿' + [head.join(';'), ...rows].join('\r\n');
  }

  localeOf(o: { locale: string }): Locale {
    return toLocale(o.locale);
  }
}
