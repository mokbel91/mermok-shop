import { formatPrice, type Locale } from '@mermok/shared';

export { formatPrice };

export const asLocale = (l: string) => l as Locale;

/** Absolute site URL for canonical/hreflang/JSON-LD. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
