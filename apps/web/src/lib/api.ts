import 'server-only';
import type {
  CategoryDto,
  FaqItemDto,
  Locale,
  PageDto,
  Paginated,
  ProductDetailDto,
  ProductFacetsDto,
  ProductListItemDto,
  SiteSettingsDto,
} from '@mermok/shared';

/**
 * Server-side API access for Server Components. Responses are cached and tagged
 * so the API's revalidation webhook (POST /api/revalidate) can refresh them on publish.
 */
const API = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';

export class ApiNotFound extends Error {}

type FetchOpts = { tags?: string[]; revalidate?: number | false };

async function get<T>(path: string, locale: Locale, opts: FetchOpts = {}): Promise<T> {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${API}${path}${sep}locale=${locale}`, {
    headers: { 'accept-language': locale },
    next: { tags: opts.tags, revalidate: opts.revalidate ?? 300 },
  });
  if (res.status === 404) throw new ApiNotFound(path);
  if (!res.ok) throw new Error(`API ${res.status} on ${path}`);
  return (await res.json()) as T;
}

export interface ProductListQuery {
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  finish?: string;
  height?: string;
  featured?: boolean;
  unique?: boolean;
  q?: string;
  ids?: string;
  sort?: 'featured' | 'newest' | 'price_asc' | 'price_desc';
  page?: number;
  pageSize?: number;
}

export function toQueryString(q: Record<string, unknown>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const getProducts = (locale: Locale, q: ProductListQuery = {}) =>
  get<Paginated<ProductListItemDto>>(`/products${toQueryString({ ...q })}`, locale, {
    tags: ['products'],
  });

export const getFacets = (locale: Locale, q: ProductListQuery = {}) =>
  get<ProductFacetsDto & { counts: Record<'category' | 'finish' | 'height', Record<string, number>> }>(
    `/products/facets${toQueryString({ ...q })}`,
    locale,
    { tags: ['products'] },
  );

export const getProduct = (locale: Locale, slug: string) =>
  get<ProductDetailDto>(`/products/${encodeURIComponent(slug)}`, locale, {
    tags: ['products'],
  });

export const getCategories = (locale: Locale) =>
  get<CategoryDto[]>('/categories', locale, { tags: ['categories', 'products'] });

export const getPageByKey = (locale: Locale, key: string) =>
  get<PageDto>(`/pages/key/${key}`, locale, { tags: ['pages'] });

export const getPageBySlug = (locale: Locale, slug: string) =>
  get<PageDto>(`/pages/${encodeURIComponent(slug)}`, locale, { tags: ['pages'] });

export const getFaq = (locale: Locale) => get<FaqItemDto[]>('/faq', locale, { tags: ['faq'] });

export const getSettings = (locale: Locale) =>
  get<SiteSettingsDto>('/settings', locale, { tags: ['settings'] });

/** Home page CMS blocks (hero copy, announcement) – FR-46. */
export interface HomeBlocks {
  announcement?: string;
  heroEyebrow?: string;
  heroTitle?: string;
  heroTagline?: string;
  heroText?: string;
}

export async function getHomeBlocks(locale: Locale): Promise<HomeBlocks> {
  try {
    return ((await getPageByKey(locale, 'home')).blocks ?? {}) as HomeBlocks;
  } catch {
    return {};
  }
}

export async function getSitemapData() {
  const res = await fetch(`${API}/seo/sitemap`, { next: { tags: ['products', 'pages', 'categories'], revalidate: 3600 } });
  if (!res.ok) throw new Error('sitemap data unavailable');
  return (await res.json()) as Record<
    'products' | 'categories' | 'pages',
    Array<{ lastModified: string; slugs: Partial<Record<Locale, string>> }>
  >;
}
