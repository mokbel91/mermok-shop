import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';
import type { Prisma } from '@prisma/client';
import type { CartDto, CartLineDto, DeliveryMethod, Locale } from '@mermok/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { pickTranslation } from '../../common/i18n/translate';
import { MediaService } from '../media/media.service';
import { SettingsService } from '../content/settings.service';
import { PricingService } from './pricing.service';

export const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' },
    include: {
      product: {
        include: {
          translations: true,
          variants: { include: { translations: true } },
          images: { orderBy: { sort: 'asc' }, take: 1, include: { media: { include: { translations: true } } } },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

export type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartInclude }>;
type CartItemFull = CartWithItems['items'][number];

export interface ResolvedLine {
  item: CartItemFull;
  unitPriceCents: number;
  stock: number;
  name: string;
  slug: string;
  material: string;
  variantLabel: string | null;
  sku: string;
}

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly pricing: PricingService,
    private readonly media: MediaService,
    private readonly i18n: I18nService,
  ) {}

  async load(cartId: string | undefined): Promise<CartWithItems | null> {
    if (!cartId) return null;
    return this.prisma.cart.findUnique({ where: { id: cartId }, include: cartInclude });
  }

  async ensure(cartId: string | undefined, customerId?: string): Promise<CartWithItems> {
    const existing = await this.load(cartId);
    if (existing) {
      if (customerId && !existing.customerId) {
        await this.prisma.cart.update({ where: { id: existing.id }, data: { customerId } });
      }
      return existing;
    }
    return this.prisma.cart.create({ data: { customerId }, include: cartInclude });
  }

  resolveLine(item: CartItemFull, locale: Locale): ResolvedLine {
    const p = item.product;
    const tr = pickTranslation(p.translations, locale);
    const variants = p.variants.filter((v) => item.variantIds.includes(v.id));
    const unitPriceCents = p.priceCents + variants.reduce((s, v) => s + v.priceDeltaCents, 0);
    const stock = Math.min(p.stock, ...variants.map((v) => v.stock));
    const variantLabel =
      variants.map((v) => pickTranslation(v.translations, locale)?.label ?? v.sku).join(' · ') || null;
    const sku = variants.length ? variants.map((v) => v.sku).join('+') : p.sku;
    return {
      item,
      unitPriceCents,
      stock,
      name: tr?.name ?? p.sku,
      slug: tr?.slug ?? p.id,
      material: tr?.material ?? '',
      variantLabel,
      sku,
    };
  }

  async toDto(cart: CartWithItems | null, locale: Locale): Promise<CartDto> {
    const s = await this.settings.all();
    const items = (cart?.items ?? []).filter((i) => i.product.status === 'PUBLISHED');
    const lines: CartLineDto[] = items.map((item) => {
      const r = this.resolveLine(item, locale);
      const img = item.product.images[0]?.media;
      return {
        id: item.id,
        productId: item.productId,
        variantIds: item.variantIds,
        name: r.name,
        variantLabel: r.variantLabel,
        material: r.material,
        slug: r.slug,
        image: img ? this.media.toDto(img, locale) : null,
        unitPriceCents: r.unitPriceCents,
        quantity: item.quantity,
        lineTotalCents: r.unitPriceCents * item.quantity,
        stock: r.stock,
      };
    });
    const method = (cart?.deliveryMethod ?? 'DHL_STANDARD') as DeliveryMethod;
    const giftWrap = cart?.giftWrap ?? false;
    return {
      id: cart?.id ?? '',
      lines,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      deliveryMethod: method,
      giftWrap,
      totals: this.pricing.totals(lines, method, giftWrap, s),
    };
  }

  private async assertStock(productId: string, variantIds: string[], quantity: number, inCart = 0) {
    const p = await this.prisma.product.findUnique({ where: { id: productId }, include: { variants: true } });
    if (!p || p.status !== 'PUBLISHED') throw new NotFoundException('errors.notFound');
    const chosen = p.variants.filter((v) => variantIds.includes(v.id));
    if (chosen.length !== variantIds.length) throw new BadRequestException('errors.notFound');
    const options = new Set(chosen.map((v) => v.option));
    if (options.size !== chosen.length) throw new BadRequestException('One variant per option');
    // a product with options needs one choice per option (e.g. a quick add from the shop list cannot skip them)
    if (new Set(p.variants.map((v) => v.option)).size !== options.size) throw new BadRequestException('errors.chooseVariant');
    const stock = Math.min(p.stock, ...chosen.map((v) => v.stock));
    // e.g. a unique piece (stock 1) that is already in the cart: say so instead of a generic error
    if (quantity > stock && inCart > 0 && inCart >= stock) throw new BadRequestException('errors.alreadyInCartMax');
    if (quantity > stock) throw new BadRequestException('errors.outOfStock');
  }

  async addItem(cartId: string, productId: string, variantIds: string[] = [], quantity: number) {
    const ids = [...new Set(variantIds)].sort();
    const variantKey = ids.join('|');
    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_productId_variantKey: { cartId, productId, variantKey } },
    });
    const next = (existing?.quantity ?? 0) + quantity;
    await this.assertStock(productId, ids, next, existing?.quantity ?? 0);
    if (existing) {
      await this.prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: next } });
    } else {
      await this.prisma.cartItem.create({ data: { cartId, productId, variantIds: ids, variantKey, quantity } });
    }
    await this.prisma.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
  }

  async updateItem(cartId: string, itemId: string, quantity: number) {
    const item = await this.prisma.cartItem.findFirst({ where: { id: itemId, cartId } });
    if (!item) throw new NotFoundException('errors.notFound');
    if (quantity <= 0) {
      await this.prisma.cartItem.delete({ where: { id: itemId } });
      return;
    }
    await this.assertStock(item.productId, item.variantIds, quantity);
    await this.prisma.cartItem.update({ where: { id: itemId }, data: { quantity } });
  }

  async removeItem(cartId: string, itemId: string) {
    await this.prisma.cartItem.deleteMany({ where: { id: itemId, cartId } });
  }

  async update(cartId: string, data: { deliveryMethod?: DeliveryMethod; giftWrap?: boolean }) {
    await this.prisma.cart.update({ where: { id: cartId }, data });
  }

  async deliveryOptions(cart: CartWithItems | null, locale: Locale) {
    const dto = await this.toDto(cart, locale);
    const s = await this.settings.all();
    const t = (k: string) => this.i18n.t(`common.delivery.${k}`, { lang: locale }) as string;
    return this.pricing.deliveryOptions(dto.totals.subtotalCents, s, {
      DHL_STANDARD: t('DHL_STANDARD'),
      DHL_EXPRESS: t('DHL_EXPRESS'),
    });
  }
}
