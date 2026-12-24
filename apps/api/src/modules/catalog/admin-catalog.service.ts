import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { LOCALES } from '@mermok/shared';
import type { Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { slugify } from '../../common/i18n/translate';
import { MediaService } from '../media/media.service';
import { RevalidateService } from '../seo/revalidate.service';
import type { CategoryInputDto, ProductInputDto, ProductTranslationDto } from './admin-catalog.dto';

const adminInclude = {
  translations: true,
  variants: { orderBy: { sort: 'asc' }, include: { translations: true } },
  images: { orderBy: { sort: 'asc' }, include: { media: { include: { translations: true } } } },
  category: { include: { translations: true } },
  processSteps: { orderBy: { sort: 'asc' }, include: { translations: true } },
} satisfies Prisma.ProductInclude;

type AdminProduct = Prisma.ProductGetPayload<{ include: typeof adminInclude }>;

const REQUIRED_FIELDS: Array<keyof ProductTranslationDto> = ['name', 'slug'];

@Injectable()
export class AdminCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
    private readonly revalidate: RevalidateService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  toAdmin(p: AdminProduct) {
    const de = p.translations.find((t) => t.locale === 'de');
    return {
      ...p,
      name: de?.name ?? p.sku,
      categoryName: p.category?.translations.find((t) => t.locale === 'de')?.name ?? null,
      images: p.images.map((i) => this.media.toAdmin(i.media)),
      imageIds: p.images.map((i) => i.mediaId),
      variants: p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        option: v.option,
        priceDeltaCents: v.priceDeltaCents,
        stock: v.stock,
        labels: Object.fromEntries(v.translations.map((t) => [t.locale, t.label])),
      })),
      processSteps: p.processSteps.map((st) => ({
        id: st.id,
        visible: st.visible,
        imageUrl: st.imageUrl,
        videoUrl: st.videoUrl,
        titles: Object.fromEntries(st.translations.map((t) => [t.locale, t.title])),
        texts: Object.fromEntries(st.translations.map((t) => [t.locale, t.text])),
      })),
      missingLocales: this.missingLocales(p.translations),
    };
  }

  missingLocales(translations: Array<{ locale: string; isDraft?: boolean | null }>) {
    return LOCALES.filter((l) => {
      const t = translations.find((x) => x.locale === l) as Record<string, unknown> | undefined;
      return !t || REQUIRED_FIELDS.some((f) => !t[f]) || !!t.isDraft;
    });
  }

  async list(where: Prisma.ProductWhereInput, skip: number, take: number, orderBy: Prisma.ProductOrderByWithRelationInput) {
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({ where, skip, take, orderBy, include: adminInclude }),
      this.prisma.product.count({ where }),
    ]);
    return { items: rows.map((r) => this.toAdmin(r)), total };
  }

  async get(id: string) {
    return this.toAdmin(await this.prisma.product.findUniqueOrThrow({ where: { id }, include: adminInclude }));
  }

  private normalizeTranslations(dto: ProductInputDto) {
    return dto.translations.map((t) => ({
      ...t,
      slug: slugify(t.slug || t.name) || slugify(dto.sku),
      description: t.description ?? '',
      material: t.material ?? '',
    }));
  }

  private assertPublishable(dto: ProductInputDto, translations: ProductTranslationDto[]) {
    if (dto.status !== 'PUBLISHED') return;
    const missing = this.missingLocales(translations);
    if (missing.length) {
      throw new BadRequestException({
        message: 'errors.missingTranslations',
        args: { locales: missing.join(', ').toUpperCase() },
        missingLocales: missing,
      });
    }
  }

  private scalarData(dto: ProductInputDto) {
    return {
      sku: dto.sku,
      priceCents: dto.priceCents,
      compareAtCents: dto.compareAtCents ?? null,
      stock: dto.stock,
      status: dto.status ?? 'DRAFT',
      badge: dto.badge ?? null,
      featured: dto.featured ?? false,
      isUnique: dto.isUnique ?? false,
      sort: dto.sort ?? 0,
      foodSafe: dto.foodSafe ?? false,
      finish: dto.finish ?? null,
      weightG: dto.weightG ?? null,
      heightCm: dto.heightCm ?? null,
      widthCm: dto.widthCm ?? null,
      depthCm: dto.depthCm ?? null,
      videoUrl: dto.videoUrl || null,
      ...(dto.showProcess !== undefined ? { showProcess: dto.showProcess } : {}),
      categoryId: dto.categoryId || null,
    };
  }

  async save(id: string | null, dto: ProductInputDto) {
    const translations = this.normalizeTranslations(dto);
    this.assertPublishable(dto, translations);
    const existing = id ? await this.prisma.product.findUniqueOrThrow({ where: { id } }) : null;
    const data = {
      ...this.scalarData(dto),
      publishedAt:
        dto.status === 'PUBLISHED' ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
    };

    const productId = await this.prisma.$transaction(async (tx) => {
      const product = id
        ? await tx.product.update({ where: { id }, data })
        : await tx.product.create({ data });

      // a renamed product keeps its old links working: 301 from the old slug to the new one
      const oldSlugs = id ? await tx.productTranslation.findMany({ where: { productId: id }, select: { locale: true, slug: true } }) : [];
      for (const t of translations) {
        const before = oldSlugs.find((o) => o.locale === t.locale)?.slug;
        if (before && t.slug && before !== t.slug) await this.redirectSlug(tx, t.locale, before, t.slug);
      }

      for (const t of translations) {
        const { locale, ...rest } = t;
        await tx.productTranslation.upsert({
          where: { productId_locale: { productId: product.id, locale } },
          update: rest,
          create: { productId: product.id, locale, ...rest },
        });
      }

      if (dto.variants) {
        const keep = dto.variants.filter((v) => v.id).map((v) => v.id as string);
        await tx.variant.deleteMany({ where: { productId: product.id, id: { notIn: keep } } });
        for (const [i, v] of dto.variants.entries()) {
          const vData = { sku: v.sku, option: v.option, priceDeltaCents: v.priceDeltaCents, stock: v.stock, sort: i };
          const variant = v.id
            ? await tx.variant.update({ where: { id: v.id }, data: vData })
            : await tx.variant.create({ data: { ...vData, productId: product.id } });
          for (const [locale, label] of Object.entries(v.labels ?? {})) {
            if (!label) continue;
            await tx.variantTranslation.upsert({
              where: { variantId_locale: { variantId: variant.id, locale } },
              update: { label },
              create: { variantId: variant.id, locale, label },
            });
          }
        }
      }

      if (dto.processSteps) {
        // sections not sent anymore were removed in the form
        const keep = dto.processSteps.filter((st) => st.id).map((st) => st.id as string);
        await tx.productProcessStep.deleteMany({ where: { productId: product.id, id: { notIn: keep } } });
        for (const [sort, st] of dto.processSteps.entries()) {
          const stData = { sort, visible: st.visible ?? true, imageUrl: st.imageUrl || null, videoUrl: st.videoUrl || null };
          const step = st.id
            ? await tx.productProcessStep.update({ where: { id: st.id, productId: product.id }, data: stData })
            : await tx.productProcessStep.create({ data: { ...stData, productId: product.id } });
          for (const locale of LOCALES) {
            const title = st.titles?.[locale]?.trim() ?? '';
            const text = st.texts?.[locale]?.trim() ?? '';
            await tx.productProcessStepTranslation.upsert({
              where: { stepId_locale: { stepId: step.id, locale } },
              update: { title, text },
              create: { stepId: step.id, locale, title, text },
            });
          }
        }
      }

      if (dto.imageIds) {
        await tx.productImage.deleteMany({ where: { productId: product.id } });
        await tx.productImage.createMany({
          data: dto.imageIds.map((mediaId, sort) => ({ productId: product.id, mediaId, sort })),
        });
      }
      return product.id;
    });

    this.revalidate.trigger(['products', `product:${productId}`, 'redirects']);
    return this.get(productId);
  }

  /** 301 /{locale}/p/{old} -> /{locale}/p/{new}; earlier redirects to the old address follow along (no chains). */
  private async redirectSlug(tx: Prisma.TransactionClient, locale: string, from: string, to: string) {
    const fromPath = `/${locale}/p/${from}`;
    const toPath = `/${locale}/p/${to}`;
    await tx.redirect.deleteMany({ where: { fromPath: toPath } }); // renamed back: the new address is live again
    await tx.redirect.updateMany({ where: { toPath: fromPath }, data: { toPath } });
    await tx.redirect.upsert({ where: { fromPath }, update: { toPath, statusCode: 301 }, create: { fromPath, toPath, statusCode: 301 } });
  }

  async remove(id: string) {
    const used = await this.prisma.orderRequest.count({
      where: { items: { array_contains: [{ productId: id }] } },
    });
    if (used > 0) {
      // keep order history intact – archive instead of delete
      await this.prisma.product.update({ where: { id }, data: { status: 'ARCHIVED' } });
    } else {
      await this.prisma.product.delete({ where: { id } });
    }
    this.revalidate.trigger(['products']);
    return { id };
  }

  /**
   * Permanently delete an archived product. Variants, translations, image links, process steps,
   * wishlist and cart lines cascade in the database; media files, categories and orders stay.
   * Orders keep their own snapshot (name, SKU, price) in `items`, so order history is unchanged.
   */
  async purge(id: string) {
    const p = await this.prisma.product.findUniqueOrThrow({ where: { id }, select: { status: true } });
    if (p.status !== 'ARCHIVED') throw new BadRequestException('errors.productNotArchived');
    await this.prisma.product.delete({ where: { id } });
    this.revalidate.trigger(['products', `product:${id}`]);
    return { id };
  }

  /** Whether automatic translation is available (no key value is ever returned). */
  translationStatus() {
    return { deepl: !!this.config.get('DEEPL_API_KEY', { infer: true }) };
  }

  /** Pre-fill missing EN/AR translations from German via DeepL, saved as unpublished drafts. */
  async translateDraft(id: string) {
    const key = this.config.get('DEEPL_API_KEY', { infer: true });
    if (!key) throw new BadRequestException('errors.translationNotConfigured');
    const p = await this.prisma.product.findUniqueOrThrow({ where: { id }, include: { translations: true } });
    const de = p.translations.find((t) => t.locale === 'de');
    if (!de) throw new BadRequestException('German translation required first');
    const fields = ['name', 'subtitle', 'description', 'material', 'manufacturing', 'finishLabel', 'care', 'safetyInfo', 'seoTitle', 'seoDescription'] as const;
    const host = key.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com';
    for (const locale of ['en', 'ar'] as const) {
      if (p.translations.some((t) => t.locale === locale && !t.isDraft)) continue;
      const texts = fields.map((f) => de[f] ?? '');
      const res = await fetch(`https://${host}/v2/translate`, {
        method: 'POST',
        headers: { Authorization: `DeepL-Auth-Key ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ text: texts, source_lang: 'DE', target_lang: locale === 'en' ? 'EN-GB' : 'AR' }),
      });
      if (!res.ok) throw new BadRequestException(`DeepL error ${res.status}`);
      const json = (await res.json()) as { translations: Array<{ text: string }> };
      const out = Object.fromEntries(fields.map((f, i) => [f, json.translations[i]?.text || null]));
      const name = (out.name as string) || de.name;
      const data = { ...out, name, description: (out.description as string) ?? '', material: (out.material as string) ?? '', slug: slugify(name) || `${de.slug}-${locale}`, isDraft: true };
      await this.prisma.productTranslation.upsert({
        where: { productId_locale: { productId: id, locale } },
        update: data,
        create: { productId: id, locale, ...data },
      });
    }
    return this.get(id);
  }

  // ───────── categories ─────────

  async listCategories() {
    const rows = await this.prisma.category.findMany({
      orderBy: { sort: 'asc' },
      include: { translations: true, image: { include: { translations: true } }, _count: { select: { products: true } } },
    });
    return rows.map((c) => ({
      ...c,
      name: c.translations.find((t) => t.locale === 'de')?.name ?? c.key,
      image: c.image ? this.media.toAdmin(c.image) : null,
      productCount: c._count.products,
    }));
  }

  async saveCategory(id: string | null, dto: CategoryInputDto) {
    const data = { key: dto.key, sort: dto.sort ?? 0, imageId: dto.imageId || null };
    const cat = id
      ? await this.prisma.category.update({ where: { id }, data })
      : await this.prisma.category.create({ data });
    for (const t of dto.translations) {
      const { locale, ...rest } = t;
      const row = { ...rest, slug: slugify(t.slug || t.name) };
      await this.prisma.categoryTranslation.upsert({
        where: { categoryId_locale: { categoryId: cat.id, locale } },
        update: row,
        create: { categoryId: cat.id, locale, ...row },
      });
    }
    this.revalidate.trigger(['categories', 'products']);
    return (await this.listCategories()).find((c) => c.id === cat.id);
  }
}
