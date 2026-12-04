import type { Metadata } from 'next';
import { LOCALES, type Locale } from '@mermok/shared';
import { getPathname } from '@/i18n/navigation';
import type { AppPathname } from '@/i18n/routing';
import { SITE_URL } from './format';

type Params = Record<string, string>;

/**
 * Metadata for a localized page: unique title/description, self-canonical,
 * hreflang for de/en/ar + x-default (→ de), OpenGraph (NFR-07, SEO plan).
 *
 * `params` is either the same for every locale (`{ slug: 'x' }`) or per locale
 * (`{ de: { slug: 'kupfer-kandelaber' }, en: { slug: 'copper-candelabra' } }`);
 * with per-locale params, locales without an entry get no hreflang link.
 */
export function pageMetadata(opts: {
  locale: Locale;
  pathname: AppPathname;
  params?: Params | Partial<Record<Locale, Params>>;
  title: string;
  description?: string;
  image?: string | null;
  noindex?: boolean;
}): Metadata {
  const p = opts.params as Record<string, unknown> | undefined;
  const perLocale = !!p && LOCALES.some((l) => l in p);
  const paramsFor = (l: Locale): Params | undefined =>
    perLocale ? (p as Partial<Record<Locale, Params>>)[l] : (p as Params | undefined);

  const url = (l: Locale) => {
    const params = paramsFor(l);
    const href = (params ? { pathname: opts.pathname, params } : opts.pathname) as Parameters<
      typeof getPathname
    >[0]['href'];
    return `${SITE_URL}${getPathname({ locale: l, href })}`;
  };

  const languages: Record<string, string> = {};
  for (const l of LOCALES) {
    if (perLocale && !paramsFor(l)) continue;
    languages[l] = url(l);
  }
  if (languages.de) languages['x-default'] = languages.de;

  return {
    title: opts.title,
    description: opts.description,
    alternates: { canonical: url(opts.locale), languages },
    robots: opts.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      title: opts.title,
      description: opts.description,
      url: url(opts.locale),
      siteName: 'Mermok',
      locale: opts.locale === 'de' ? 'de_DE' : opts.locale === 'ar' ? 'ar_AR' : 'en_GB',
      type: 'website',
      images: [{ url: opts.image ?? `${SITE_URL}/images/hero.jpg` }],
    },
  };
}
