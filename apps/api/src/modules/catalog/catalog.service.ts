import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  CategoryDto,
  Locale,
  Paginated,
  ProductDetailDto,
  ProductFacetsDto,
  ProductListItemDto,
  SearchSuggestionsDto,
} from '@mermok/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { rankSearch, type SearchDoc } from './search-rank';
import { CatalogMapper, productDetailInclude, productListInclude } from './catalog.mapper';

export interface ProductQuery {
  category?: string; // comma-separated slugs or keys
  minPrice?: number;
  maxPrice?: number;
  finish?: string; // comma-separated
  height?: string; // comma-separated: lt20, 20to35, gt35
  featured?: boolean;
  unique?: boolean;
  q?: string;
  ids?: string; // comma-separated
  sort?: 'featured' | 'newest' | 'price_asc' | 'price_desc';
  page?: number;
  pageSize?: number;
}

const csv = (s?: string) =>
  (s ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: CatalogMapper,
  ) {}

  private publishedWhere(locale: Locale, query: ProductQuery, matchIds?: string[]): Prisma.ProductWhereInput {
    const and: Prisma.ProductWhereInput[] = [{ status: 'PUBLISHED' }];
    const cats = csv(query.category);
    if (cats.length) {
      and.push({
        category: {
          OR: [{ key: { in: cats } }, { translations: { some: { slug: { in: cats } } } }],
        },
      });
    }
    if (query.minPrice != null) and.push({ priceCents: { gte: query.minPrice } });
    if (query.maxPrice != null) and.push({ priceCents: { lte: query.maxPrice } });
    const finishes = csv(query.finish);
    if (finishes.length) and.push({ finish: { in: finishes } });
    const heights = csv(query.height);
    if (heights.length) {
      const or: Prisma.ProductWhereInput[] = [];
      if (heights.includes('lt20')) or.push({ heightCm: { lt: 20 } });
      if (heights.includes('20to35')) or.push({ heightCm: { gte: 20, lte: 35 } });
      if (heights.includes('gt35')) or.push({ heightCm: { gt: 35 } });
      if (or.length) and.push({ OR: or });
    }
    if (query.featured) and.push({ featured: true });
    if (query.unique) and.push({ isUnique: true });
    const ids = csv(query.ids);
    if (ids.length) and.push({ id: { in: ids } });
    // text search is ranked in memory (see search-rank.ts); only its matching ids reach the query
    if (matchIds) and.push({ id: { in: matchIds } });
    return { AND: and };
  }

  private orderBy(sort: ProductQuery['sort']): Prisma.ProductOrderByWithRelationInput[] {
    switch (sort) {
      case 'newest':
        return [{ createdAt: 'desc' }];
      case 'price_asc':
        return [{ priceCents: 'asc' }];
      case 'price_desc':
        return [{ priceCents: 'desc' }];
      default:
        return [{ featured: 'desc' }, { sort: 'asc' }, { createdAt: 'desc' }];
    }
  }

  async list(locale: Locale, query: ProductQuery): Promise<Paginated<ProductListItemDto>> {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(48, Math.max(1, query.pageSize ?? 12));
    const matches = query.q ? await this.searchMatches(locale, query.q) : undefined;
    const where = this.publishedWhere(locale, query, matches && [...matches.keys()]);
    // a search without an explicit sort is ordered by relevance (see search-rank.ts)
    if (matches && (!query.sort || query.sort === 'featured')) return this.byRelevance(locale, matches, where, page, pageSize);
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: productListInclude,
        orderBy: this.orderBy(query.sort),
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items: rows.map((r) => this.mapper.listItem(r, locale)), total, page, pageSize };
  }

  /** Search hits for the published catalogue: id -> relevance score (see search-rank.ts for the rules). */
  private async searchMatches(locale: Locale, q: string): Promise<Map<string, number>> {
    const products = await this.prisma.product.findMany({
      where: { status: 'PUBLISHED' },
      select: {
        id: true,
        sku: true,
        translations: { where: { locale: { in: [locale, 'de'] } }, select: { locale: true, name: true, subtitle: true, description: true } },
        category: { select: { translations: { select: { name: true } } } },
      },
    });
    const docs: SearchDoc[] = products.map((p) => {
      const own = p.translations.filter((t) => t.locale === locale);
      const texts = own.length ? own : p.translations;
      return {
        id: p.id,
        sku: p.sku,
        names: texts.map((t) => t.name),
        categories: (p.category?.translations ?? []).map((t) => t.name),
        texts: texts.flatMap((t) => [t.subtitle ?? '', t.description]),
      };
    });
    return rankSearch(docs, q);
  }

  private async byRelevance(
    locale: Locale,
    matches: Map<string, number>,
    where: Prisma.ProductWhereInput,
    page: number,
    pageSize: number,
  ): Promise<Paginated<ProductListItemDto>> {
    const hits = await this.prisma.product.findMany({ where, select: { id: true, featured: true, sort: true, createdAt: true } });
    hits.sort(
      (a, b) =>
        (matches.get(b.id) ?? 0) - (matches.get(a.id) ?? 0) ||
        Number(b.featured) - Number(a.featured) ||
        a.sort - b.sort ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    );
    const ids = hits.slice((page - 1) * pageSize, page * pageSize).map((h) => h.id);
    const rows = await this.prisma.product.findMany({ where: { id: { in: ids } }, include: productListInclude });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const ordered = ids.map((id) => byId.get(id)).filter((r): r is (typeof rows)[number] => !!r);
    return { items: ordered.map((r) => this.mapper.listItem(r, locale)), total: hits.length, page, pageSize };
  }

  async facets(): Promise<ProductFacetsDto> {
    const where = { status: 'PUBLISHED' as const };
    const [finishes, agg] = await Promise.all([
      this.prisma.product.findMany({ where, select: { finish: true }, distinct: ['finish'] }),
      this.prisma.product.aggregate({ where, _min: { priceCents: true }, _max: { priceCents: true } }),
    ]);
    return {
      finishes: finishes.map((f) => f.finish).filter((f): f is string => !!f),
      sizes: ['lt20', '20to35', 'gt35'],
      minPriceCents: agg._min.priceCents ?? 0,
      maxPriceCents: agg._max.priceCents ?? 0,
    };
  }

  /** Counts per filter value for the current filter context (excluding the facet itself). */
  async facetCounts(locale: Locale, query: ProductQuery) {
    const matchIds = query.q ? [...(await this.searchMatches(locale, query.q)).keys()] : undefined;
    const count = (q: ProductQuery) => this.prisma.product.count({ where: this.publishedWhere(locale, q, matchIds) });
    const cats = await this.prisma.category.findMany({ orderBy: { sort: 'asc' } });
    const [byCategory, byFinish, byHeight] = await Promise.all([
      Promise.all(cats.map(async (c) => [c.key, await count({ ...query, category: c.key })] as const)),
      Promise.all(
        ['natural', 'lacquered', 'antique'].map(async (f) => [f, await count({ ...query, finish: f })] as const),
      ),
      Promise.all(
        ['lt20', '20to35', 'gt35'].map(async (h) => [h, await count({ ...query, height: h })] as const),
      ),
    ]);
    return {
      category: Object.fromEntries(byCategory),
      finish: Object.fromEntries(byFinish),
      height: Object.fromEntries(byHeight),
    };
  }

  async bySlug(locale: Locale, slug: string): Promise<ProductDetailDto> {
    const p = await this.prisma.product.findFirst({
      where: {
        status: 'PUBLISHED',
        OR: [{ translations: { some: { slug, locale } } }, { translations: { some: { slug } } }, { id: slug }],
      },
      include: productDetailInclude,
    });
    if (!p) throw new NotFoundException('errors.notFound');
    const related = await this.prisma.product.findMany({
      where: { status: 'PUBLISHED', id: { not: p.id } },
      include: productListInclude,
      orderBy: [{ featured: 'desc' }, { sort: 'asc' }],
      take: 12,
    });
    // same category first, then the rest
    related.sort((a, b) => Number(b.categoryId === p.categoryId) - Number(a.categoryId === p.categoryId));
    return this.mapper.detail(p, locale, related.slice(0, 4));
  }

  async categories(locale: Locale): Promise<CategoryDto[]> {
    const cats = await this.prisma.category.findMany({
      orderBy: { sort: 'asc' },
      include: {
        translations: true,
        image: { include: { translations: true } },
        _count: { select: { products: { where: { status: 'PUBLISHED' } } } },
      },
    });
    return cats.map((c) => this.mapper.category(c, locale, c._count.products));
  }

  async suggest(locale: Locale, q: string): Promise<SearchSuggestionsDto> {
    if (!q || q.trim().length < 2) return { products: [], categories: [], total: 0 };
    const term = q.trim();
    const [products, categories] = await Promise.all([
      this.list(locale, { q: term, pageSize: 5 }),
      this.categories(locale),
    ]);
    const lc = term.toLowerCase();
    return {
      products: products.items,
      total: products.total,
      categories: categories.filter((c) => c.name.toLowerCase().includes(lc) || c.key.includes(lc)),
    };
  }
}
