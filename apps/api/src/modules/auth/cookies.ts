import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../../config/env';

export const COOKIES = {
  staffAccess: 'mka_at',
  staffRefresh: 'mka_rt',
  customerAccess: 'mk_at',
  customerRefresh: 'mk_rt',
  /** Not a secret: lets the storefront skip the session check for guests. */
  customerSession: 'mk_s',
  cart: 'mk_cart',
} as const;

const DAY = 24 * 60 * 60 * 1000;

export function baseCookie(env: Env): CookieOptions {
  const domain = env.COOKIE_DOMAIN && env.COOKIE_DOMAIN !== 'localhost' ? env.COOKIE_DOMAIN : undefined;
  return { httpOnly: true, sameSite: 'lax', secure: !!env.COOKIE_SECURE, domain, path: '/' };
}

export function setAuthCookies(
  res: Response,
  env: Env,
  kind: 'staff' | 'customer',
  tokens: { accessToken: string; refreshToken: string },
) {
  const base = baseCookie(env);
  const [a, r] =
    kind === 'staff'
      ? [COOKIES.staffAccess, COOKIES.staffRefresh]
      : [COOKIES.customerAccess, COOKIES.customerRefresh];
  res.cookie(a, tokens.accessToken, { ...base, maxAge: DAY });
  res.cookie(r, tokens.refreshToken, { ...base, maxAge: 30 * DAY });
  if (kind === 'customer') res.cookie(COOKIES.customerSession, '1', { ...base, httpOnly: false, maxAge: 30 * DAY });
}

export function clearAuthCookies(res: Response, env: Env, kind: 'staff' | 'customer') {
  const base = baseCookie(env);
  const [a, r] =
    kind === 'staff'
      ? [COOKIES.staffAccess, COOKIES.staffRefresh]
      : [COOKIES.customerAccess, COOKIES.customerRefresh];
  res.clearCookie(a, base);
  res.clearCookie(r, base);
  if (kind === 'customer') res.clearCookie(COOKIES.customerSession, { ...base, httpOnly: false });
}

/** Read a token from the cookie, falling back to a Bearer header (API clients, tests). */
export function tokenFrom(req: Request, cookie: string): string | null {
  const fromCookie = req.cookies?.[cookie];
  if (fromCookie) return fromCookie;
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) return h.slice(7);
  return null;
}
