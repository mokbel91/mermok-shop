import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intl = createMiddleware(routing);

type Redirect = { fromPath: string; toPath: string; statusCode: number };
let redirectCache: { at: number; map: Map<string, Redirect> } | null = null;

/** 301s managed in the dashboard, cached for a minute. */
async function redirects(): Promise<Map<string, Redirect>> {
  if (redirectCache && Date.now() - redirectCache.at < 60_000) return redirectCache.map;
  try {
    const api = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';
    const res = await fetch(`${api}/redirects`, { signal: AbortSignal.timeout(1500) });
    const rows = (await res.json()) as Redirect[];
    redirectCache = { at: Date.now(), map: new Map(rows.map((r) => [r.fromPath, r])) };
  } catch {
    redirectCache = { at: Date.now(), map: redirectCache?.map ?? new Map() };
  }
  return redirectCache.map;
}

export default async function middleware(req: NextRequest) {
  const hit = (await redirects()).get(req.nextUrl.pathname);
  if (hit) {
    return NextResponse.redirect(new URL(hit.toPath, req.url), hit.statusCode as 301 | 302 | 308);
  }
  return intl(req);
}

export const config = {
  // Skip API proxy, Next internals and files with an extension.
  matcher: ['/((?!api|_next|_vercel|brand|images|.*\\..*).*)'],
};
