import type { Response } from 'express';

/**
 * Refine simple-rest list convention: ?_start=0&_end=10&_sort=createdAt&_order=desc
 * Responds with an array body and the total in the `x-total-count` header.
 */
export interface ListQuery {
  skip: number;
  take: number;
  orderBy: Record<string, 'asc' | 'desc'> | undefined;
  q?: string;
  raw: Record<string, string | undefined>;
}

export function parseListQuery(
  query: Record<string, unknown>,
  allowedSort: string[],
  defaultSort: Record<string, 'asc' | 'desc'> = { createdAt: 'desc' },
): ListQuery {
  const raw = Object.fromEntries(
    Object.entries(query).map(([k, v]) => [k, Array.isArray(v) ? String(v[0]) : (v as string | undefined)]),
  );
  const start = Math.max(0, Number(raw._start ?? 0) || 0);
  const end = Math.max(start + 1, Number(raw._end ?? start + 25) || start + 25);
  const take = Math.min(200, end - start);
  const sort = raw._sort;
  const order = (raw._order ?? 'asc').toLowerCase() === 'desc' ? 'desc' : 'asc';
  const orderBy = sort && allowedSort.includes(sort) ? { [sort]: order as 'asc' | 'desc' } : defaultSort;
  return { skip: start, take, orderBy, q: raw.q?.trim() || undefined, raw };
}

export function sendList<T>(res: Response, items: T[], total: number): T[] {
  res.setHeader('x-total-count', String(total));
  return items;
}
