import type { ProductListQuery } from '@/lib/api';

export type SortKey = NonNullable<ProductListQuery['sort']>;
export const SORTS: SortKey[] = ['featured', 'newest', 'price_asc', 'price_desc'];
export const FINISHES = ['natural', 'lacquered', 'antique'] as const;
export const HEIGHTS = ['lt20', '20to35', 'gt35'] as const;
export const PAGE_SIZE = 12;

export interface ShopFilters {
  categories: string[]; // category keys
  finishes: string[];
  heights: string[];
  minPrice?: number; // cents
  maxPrice?: number; // cents
  sort: SortKey;
}

type Raw = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const csv = (v: string | string[] | undefined) =>
  (one(v) ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
const cents = (v: string | string[] | undefined) => {
  const n = Number(one(v));
  return Number.isFinite(n) && one(v) !== undefined && one(v) !== '' ? Math.max(0, Math.round(n)) : undefined;
};

/** URL search params → filters. Prices in the URL are integer cents. */
export function parseShopParams(raw: Raw): ShopFilters {
  const sort = one(raw.sort) as SortKey | undefined;
  return {
    categories: csv(raw.category),
    finishes: csv(raw.finish).filter((f) => (FINISHES as readonly string[]).includes(f)),
    heights: csv(raw.height).filter((h) => (HEIGHTS as readonly string[]).includes(h)),
    minPrice: cents(raw.minPrice),
    maxPrice: cents(raw.maxPrice),
    sort: sort && SORTS.includes(sort) ? sort : 'featured',
  };
}

/** Filters → API query (category route adds its own key). */
export function toApiQuery(f: ShopFilters, routeCategory?: string): ProductListQuery {
  const categories = routeCategory ? [routeCategory] : f.categories;
  return {
    category: categories.join(',') || undefined,
    finish: f.finishes.join(',') || undefined,
    height: f.heights.join(',') || undefined,
    minPrice: f.minPrice,
    maxPrice: f.maxPrice,
    sort: f.sort,
  };
}

/** Filters → URL query object (omits defaults). */
export function toUrlQuery(f: ShopFilters): Record<string, string> {
  const q: Record<string, string> = {};
  if (f.categories.length) q.category = f.categories.join(',');
  if (f.finishes.length) q.finish = f.finishes.join(',');
  if (f.heights.length) q.height = f.heights.join(',');
  if (f.minPrice !== undefined) q.minPrice = String(f.minPrice);
  if (f.maxPrice !== undefined) q.maxPrice = String(f.maxPrice);
  if (f.sort !== 'featured') q.sort = f.sort;
  return q;
}

export function activeCount(f: ShopFilters, routeCategory?: string) {
  return (
    (routeCategory ? 1 : f.categories.length) +
    f.finishes.length +
    f.heights.length +
    (f.minPrice !== undefined || f.maxPrice !== undefined ? 1 : 0)
  );
}
