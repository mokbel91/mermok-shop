'use client';

/**
 * Browser → API through the storefront's own origin (/api/v1 is rewritten to the
 * API), so cookies (cart, customer session) are first-party.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public body?: unknown,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; locale?: string } = {},
): Promise<T> {
  const url = `/api/v1${path}${init.locale ? `${path.includes('?') ? '&' : '?'}locale=${init.locale}` : ''}`;
  const res = await fetch(url, {
    method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
    credentials: 'include',
    cache: 'no-store', // live data (cart, order status) – never a stale browser copy
    headers: {
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(init.locale ? { 'accept-language': init.locale } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join(', ') : (data?.message ?? res.statusText);
    throw new ApiError(msg, res.status, data?.code, data);
  }
  return data as T;
}
