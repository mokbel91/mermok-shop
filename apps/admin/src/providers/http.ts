import type { HttpError } from '@refinedev/core';

/** All admin traffic goes through the dashboard's own origin (/api/v1 → API). */
export const API_BASE = '/api/v1';

export interface ApiHttpError extends HttpError {
  body?: Record<string, unknown>;
}

let refreshing: Promise<boolean> | null = null;

function refreshOnce(): Promise<boolean> {
  refreshing ??= fetch(`${API_BASE}/auth/staff/refresh`, { method: 'POST', credentials: 'include' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      setTimeout(() => (refreshing = null), 0);
    });
  return refreshing;
}

/**
 * fetch wrapper: sends cookies, retries once after refreshing the access token on 401,
 * and throws Refine-compatible HttpErrors (with the API body attached).
 */
export async function http<T = unknown>(
  path: string,
  init: { method?: string; body?: unknown; formData?: FormData; headers?: Record<string, string> } = {},
): Promise<{ data: T; headers: Headers }> {
  const doFetch = () =>
    fetch(`${API_BASE}${path}`, {
      method: init.method ?? (init.body !== undefined || init.formData ? 'POST' : 'GET'),
      credentials: 'include',
      headers: {
        ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
        'accept-language': currentLang(),
        ...init.headers,
      },
      body: init.formData ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
    });

  let res = await doFetch();
  if (res.status === 401 && !path.startsWith('/auth/')) {
    if (await refreshOnce()) res = await doFetch();
  }
  const text = await res.text();
  let data: unknown = undefined;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const body = (typeof data === 'object' && data ? data : {}) as Record<string, unknown>;
    const msg = Array.isArray(body.message) ? body.message.join(', ') : String(body.message ?? res.statusText);
    const err: ApiHttpError = { message: msg, statusCode: res.status, body };
    throw err;
  }
  return { data: data as T, headers: res.headers };
}

export function currentLang(): string {
  if (typeof window === 'undefined') return 'de';
  try {
    return localStorage.getItem('mk_admin_lang') ?? 'de';
  } catch {
    return 'de';
  }
}
