import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { InquiryStatus } from '@prisma/client';
import { ORDER_TRANSITIONS, toLocale, type OrderStatus } from '@mermok/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrdersService } from '../orders/orders.service';
import { MESSAGE_SELECT } from './message-select';

export interface ThreadSummary {
  email: string;
  name: string | null;
  customerId: string | null;
  orderCount: number;
  openOrders: number;
  openInquiries: number;
  openWithdrawals: number;
  messageCount: number;
  lastActivity: string;
  lastMessage: string | null;
  lastDirection: string | null;
}

const OPEN_ORDER = ['NEW', 'CONFIRMED', 'AWAITING_PAYMENT', 'PAID'] as const;

/**
 * Polpo Admin → Communication: everything exchanged with one customer (by e-mail address),
 * with each order and each inquiry as its own thread. The data lives in OrderMessage,
 * the same table the order page uses – one source of truth.
 */
@Injectable()
export class CommunicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly orders: OrdersService,
  ) {}

  normalize(email: string) {
    const e = decodeURIComponent(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+$/.test(e)) throw new BadRequestException('Invalid e-mail address');
    return e;
  }

  /** One row per customer e-mail, newest activity first. */
  async threads(q: string | undefined, skip: number, take: number, onlyOpen: boolean) {
    const like = q ? { contains: q, mode: 'insensitive' as const } : undefined;
    const [orders, inquiries, withdrawals, messages, customers] = await Promise.all([
      this.prisma.orderRequest.groupBy({
        by: ['email', 'status'],
        where: like ? { OR: [{ email: like }, { number: like }] } : undefined,
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      this.prisma.inquiry.groupBy({
        by: ['email', 'status'],
        where: like ? { OR: [{ email: like }, { name: like }] } : undefined,
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      this.prisma.withdrawal.findMany({
        where: like ? { OR: [{ email: like }, { orderNumber: like }, { name: like }] } : undefined,
        select: { email: true, processedAt: true, receivedAt: true },
      }),
      this.prisma.orderMessage.groupBy({
        by: ['email'],
        where: { email: like ?? { not: '' } },
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      this.prisma.customer.findMany({
        where: like
          ? { OR: [{ email: like }, { firstName: like }, { lastName: like }] }
          : undefined,
        select: { id: true, email: true, firstName: true, lastName: true },
      }),
    ]);

    const map = new Map<string, ThreadSummary>();
    const touch = (email: string, at: Date | null | undefined) => {
      const key = email.toLowerCase();
      let t = map.get(key);
      if (!t) {
        t = {
          email: key,
          name: null,
          customerId: null,
          orderCount: 0,
          openOrders: 0,
          openInquiries: 0,
          openWithdrawals: 0,
          messageCount: 0,
          lastActivity: new Date(0).toISOString(),
          lastMessage: null,
          lastDirection: null,
        };
        map.set(key, t);
      }
      if (at && at.toISOString() > t.lastActivity) t.lastActivity = at.toISOString();
      return t;
    };

    for (const o of orders) {
      const t = touch(o.email, o._max.createdAt);
      t.orderCount += o._count._all;
      if ((OPEN_ORDER as readonly string[]).includes(o.status)) t.openOrders += o._count._all;
    }
    for (const i of inquiries) {
      const t = touch(i.email, i._max.createdAt);
      if (i.status === 'OPEN') t.openInquiries += i._count._all;
    }
    for (const w of withdrawals) {
      const t = touch(w.email, w.receivedAt);
      if (!w.processedAt) t.openWithdrawals++;
    }
    for (const m of messages) {
      const t = touch(m.email, m._max.createdAt);
      t.messageCount += m._count._all;
    }
    // registered customers without any order or message are not conversations
    for (const c of customers) {
      const t = map.get(c.email.toLowerCase());
      if (!t) continue;
      t.customerId = c.id;
      t.name = [c.firstName, c.lastName].filter(Boolean).join(' ') || null;
    }

    let rows = [...map.values()];
    if (onlyOpen) rows = rows.filter((r) => r.openInquiries > 0 || r.openOrders > 0 || r.openWithdrawals > 0);
    rows.sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
    const total = rows.length;
    const page = rows.slice(skip, skip + take);

    // names + last message only for the visible page
    const emails = page.map((r) => r.email);
    const [lastMsgs, names] = await Promise.all([
      this.prisma.orderMessage.findMany({
        where: { email: { in: emails } },
        orderBy: { createdAt: 'desc' },
        distinct: ['email'],
        select: { email: true, body: true, direction: true },
      }),
      this.prisma.orderRequest.findMany({
        where: { email: { in: emails } },
        orderBy: { createdAt: 'desc' },
        distinct: ['email'],
        select: { email: true, shippingAddress: true },
      }),
    ]);
    for (const r of page) {
      const m = lastMsgs.find((x) => x.email === r.email);
      if (m) {
        r.lastMessage = m.body.slice(0, 160);
        r.lastDirection = m.direction;
      }
      if (!r.name) {
        const a = names.find((x) => x.email === r.email)?.shippingAddress as
          Record<string, string> | undefined;
        r.name = a ? `${a.firstName ?? ''} ${a.lastName ?? ''}`.trim() || null : null;
      }
    }
    return { rows: page, total };
  }

  /** Everything for one customer: orders, inquiries and withdrawals (each its own thread), general messages. */
  async thread(rawEmail: string) {
    const email = this.normalize(rawEmail);
    const insensitive = { equals: email, mode: 'insensitive' as const };
    const [customer, orders, inquiries, withdrawals, messages] = await Promise.all([
      this.prisma.customer.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          locale: true,
          createdAt: true,
        },
      }),
      this.prisma.orderRequest.findMany({
        where: { email: insensitive },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.inquiry.findMany({
        where: { email: insensitive },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.withdrawal.findMany({
        where: { email: insensitive },
        orderBy: { receivedAt: 'desc' },
        include: { order: { select: { id: true, number: true, status: true, totalCents: true } } },
      }),
      this.prisma.orderMessage.findMany({
        where: { email },
        orderBy: { createdAt: 'asc' },
        select: MESSAGE_SELECT,
      }),
    ]);
    if (!customer && orders.length === 0 && inquiries.length === 0 && withdrawals.length === 0 && messages.length === 0) {
      throw new NotFoundException('errors.notFound');
    }
    const addr = orders[0]?.shippingAddress as Record<string, string> | undefined;
    const name =
      [customer?.firstName, customer?.lastName].filter(Boolean).join(' ') ||
      (addr ? `${addr.firstName ?? ''} ${addr.lastName ?? ''}`.trim() : '') ||
      inquiries[0]?.name ||
      null;

    return {
      email,
      name,
      customer,
      locale: customer?.locale ?? orders[0]?.locale ?? inquiries[0]?.locale ?? 'de',
      orders: orders.map((o) => ({
        ...this.orders.toDto(o),
        allowedTransitions: ORDER_TRANSITIONS[o.status as OrderStatus],
        messages: messages.filter((m) => m.orderId === o.id && !m.withdrawalId),
      })),
      inquiries: inquiries.map((i) => ({
        ...i,
        messages: messages.filter((m) => m.inquiryId === i.id),
      })),
      withdrawals: withdrawals.map((w) => ({
        ...w,
        order: w.order ? { ...w.order, allowedTransitions: ORDER_TRANSITIONS[w.order.status as OrderStatus] } : null,
        messages: messages.filter((m) => m.withdrawalId === w.id),
      })),
      general: messages.filter((m) => !m.orderId && !m.inquiryId && !m.withdrawalId),
    };
  }

  /**
   * Reply from the dashboard. The recipient is always the conversation's customer address from the
   * database – never an address taken from a mail header – so a reply cannot end up at vertrieb@.
   */
  async reply(
    rawEmail: string,
    dto: { body: string; direction: 'OUT' | 'IN'; inquiryId?: string; withdrawalId?: string; subject?: string },
    userId: string,
  ) {
    const email = this.normalize(rawEmail);
    if (this.notifications.isOwnAddress(email))
      throw new BadRequestException('This is the shop mailbox, not a customer');
    const body = dto.body.trim();

    let inquiry: { id: string; name: string; locale: string; status: InquiryStatus } | null = null;
    if (dto.inquiryId) {
      inquiry = await this.prisma.inquiry.findFirst({
        where: { id: dto.inquiryId, email: { equals: email, mode: 'insensitive' } },
        select: { id: true, name: true, locale: true, status: true },
      });
      // data isolation: the inquiry must belong to this customer
      if (!inquiry) throw new NotFoundException('errors.notFound');
    }
    let withdrawal: { id: string; name: string; locale: string; orderNumber: string } | null = null;
    if (dto.withdrawalId) {
      withdrawal = await this.prisma.withdrawal.findFirst({
        where: { id: dto.withdrawalId, email: { equals: email, mode: 'insensitive' } },
        select: { id: true, name: true, locale: true, orderNumber: true },
      });
      if (!withdrawal) throw new NotFoundException('errors.notFound');
    }
    const customer = await this.prisma.customer.findUnique({
      where: { email },
      select: { firstName: true, locale: true },
    });
    const lastOrder = await this.prisma.orderRequest.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      select: { locale: true, shippingAddress: true },
    });
    const locale = toLocale(withdrawal?.locale ?? inquiry?.locale ?? customer?.locale ?? lastOrder?.locale ?? 'de');
    const firstName =
      customer?.firstName ??
      (lastOrder?.shippingAddress as { firstName?: string } | null)?.firstName ??
      (withdrawal ?? inquiry)?.name.trim().split(/\s+/)[0];

    let externalId: string | undefined;
    const subject = dto.subject?.trim() || (withdrawal ? `Widerruf ${withdrawal.orderNumber}` : undefined);
    if (dto.direction === 'OUT') {
      externalId = this.notifications.newMessageId();
      // answer the customer's last mail in this thread → one conversation in their mail app
      const lastIn = await this.prisma.orderMessage.findFirst({
        where: {
          email,
          inquiryId: inquiry?.id ?? null,
          withdrawalId: withdrawal?.id ?? null,
          orderId: null,
          direction: 'IN',
          externalId: { not: null },
        },
        orderBy: { createdAt: 'desc' },
        select: { externalId: true },
      });
      try {
        await this.notifications.send(
          withdrawal ? 'orderMessage' : 'customerMessage',
          email,
          locale,
          // withdrawal: subject carries the order number ("Rückfrage zu Ihrer Bestellung MRK-…")
          withdrawal
            ? { number: withdrawal.orderNumber, customerName: firstName, message: body }
            : { customerName: firstName, message: body, subject },
          { immediate: true, messageId: externalId, inReplyTo: lastIn?.externalId ?? undefined },
        );
      } catch (e) {
        throw new BadGatewayException(`Email could not be sent: ${(e as Error).message}`);
      }
    }

    const msg = await this.prisma.orderMessage.create({
      data: {
        email,
        inquiryId: inquiry?.id,
        withdrawalId: withdrawal?.id,
        direction: dto.direction,
        subject,
        body,
        source: 'ADMIN',
        externalId,
        userId,
      },
      select: MESSAGE_SELECT,
    });
    if (inquiry && dto.direction === 'OUT' && inquiry.status === 'OPEN') {
      await this.prisma.inquiry.update({ where: { id: inquiry.id }, data: { status: 'ANSWERED' } });
    }
    return msg;
  }
}
