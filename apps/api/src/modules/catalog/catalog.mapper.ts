import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  CategoryDto,
  Locale,
  ProductBadge,
  ProductDetailDto,
  ProductListItemDto,
  VariantDto,
} from '@mermok/shared';
import { availableLocalesOf, pickTranslation, slugsOf } from '../../common/i18n/translate';
import { MediaService } from '../media/media.service';

export const productListInclude = {
  translations: true,
  images: { orderBy: { sort: 'asc' }, include: { media: { include: { translations: true } } } },
  category: { include: { translations: true } },
  // option stock decides availability (see effectiveStock)
  variants: { select: { option: true, stock: true } },
} satisfies Prisma.ProductInclude;

export const productDetailInclude = {
  ...productListInclude,
  variants: { orderBy: { sort: 'asc' }, include: { translations: true } },
  // hidden sections never leave the API
  processSteps: { where: { visible: true }, orderBy: { sort: 'asc' }, include: { translations: true } },
} satisfies Prisma.ProductInclude;

export type ProductList = Prisma.ProductGetPayload<{ include: typeof productListInclude }>;
export type ProductDetail = Prisma.ProductGetPayload<{ include: typeof productDetailInclude }>;
export type CategoryWithTr = Prisma.CategoryGetPayload<{
  include: { translations: true; image: { include: { translations: true } } };
}>;

export const LOW_STOCK = 3;

export function computeBadge(p: { stock: number; badge: string | null }): ProductBadge | null {
  if (p.stock <= 0) return 'SOLD_OUT';
  if (p.stock <= LOW_STOCK) return 'LOW_STOCK';
  return (p.badge as ProductBadge | null) ?? null;
}

/**
 * Stock a customer can actually buy: the product's own stock, capped by each option group
 * (finish, size) – an option group whose variants are all at 0 makes the product sold out.
 * Shop list, search, product page, cart and checkout all use this one rule.
 */
export function effectiveStock(p: { stock: number; variants?: Array<{ option: string; stock: number }> }): number {
  const best = new Map<string, number>();
  for (const v of p.variants ?? []) best.set(v.option, Math.max(best.get(v.option) ?? 0, v.stock));
  return Math.max(0, Math.min(p.stock, ...best.values()));
}

export function sizeBucket(heightCm: number | null | undefined): string | null {
  if (heightCm == null) return null;
  if (heightCm < 20) return 'lt20';
  if (heightCm <= 35) return '20to35';
  return 'gt35';
}

@Injectable()
export class CatalogMapper {
  constructor(private readonly media: MediaService) {}

  listItem(p: ProductList, locale: Locale): ProductListItemDto {
    const tr = pickTranslation(p.translations, locale);
    const cat = p.category ? pickTranslation(p.category.translations, locale) : undefined;
    const stock = effectiveStock(p);
    return {
      id: p.id,
      sku: p.sku,
      slug: tr?.slug ?? p.id,
      slugs: slugsOf(p.translations),
      name: tr?.name ?? p.sku,
      subtitle: tr?.subtitle ?? null,
      material: tr?.material ?? '',
      priceCents: p.priceCents,
      compareAtCents: p.compareAtCents,
      stock,
      hasVariants: p.variants.length > 0,
      featured: p.featured,
      badge: computeBadge({ stock, badge: p.badge }),
      finish: p.finish,
      size: sizeBucket(p.heightCm),
      createdAt: p.createdAt.toISOString(),
      category:
        p.category && cat
          ? { id: p.category.id, key: p.category.key, name: cat.name, slug: cat.slug }
          : null,
      images: p.images.map((i) => this.media.toDto(i.media, locale)),
    };
  }

  detail(p: ProductDetail, locale: Locale, related: ProductList[]): ProductDetailDto {
    const tr = pickTranslation(p.translations, locale);
    const variants: VariantDto[] = p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      option: v.option === 'size' ? 'size' : 'finish',
      label: pickTranslation(v.translations, locale)?.label ?? v.sku,
      priceDeltaCents: v.priceDeltaCents,
      stock: v.stock,
    }));
    return {
      ...this.listItem(p, locale),
      description: tr?.description ?? '',
      care: tr?.care ?? null,
      safetyInfo: tr?.safetyInfo ?? null,
      seoTitle: tr?.seoTitle ?? null,
      seoDescription: tr?.seoDescription ?? null,
      manufacturing: tr?.manufacturing ?? null,
      finish: tr?.finishLabel ?? p.finish,
      weightG: p.weightG,
      heightCm: p.heightCm,
      widthCm: p.widthCm,
      depthCm: p.depthCm,
      foodSafe: p.foodSafe,
      videoUrl: p.videoUrl,
      processSteps: p.showProcess
        ? p.processSteps
            .map((st) => {
              const own = st.translations.find((t) => t.locale === locale);
              const de = st.translations.find((t) => t.locale === 'de');
              return {
                id: st.id,
                title: own?.title || de?.title || '',
                text: own?.text || de?.text || '',
                imageUrl: st.imageUrl,
                videoUrl: st.videoUrl,
              };
            })
            .filter((st) => st.title || st.text || st.imageUrl || st.videoUrl)
        : [],
      variants,
      availableLocales: availableLocalesOf(p.translations),
      related: related.map((r) => this.listItem(r, locale)),
    };
  }

  category(c: CategoryWithTr, locale: Locale, productCount: number): CategoryDto {
    const tr = pickTranslation(c.translations, locale);
    return {
      id: c.id,
      key: c.key,
      name: tr?.name ?? c.key,
      slug: tr?.slug ?? c.key,
      slugs: slugsOf(c.translations),
      image: c.image ? this.media.toDto(c.image, locale) : null,
      productCount,
    };
  }
}
