import type { MetadataRoute } from 'next';
import { LOCALES, type Locale } from '@mermok/shared';
import { getPathname } from '@/i18n/navigation';
import type { AppPathname } from '@/i18n/routing';
import { getSitemapData } from '@/lib/api';
import { allProducts } from '@/lib/catalog-export';
import { SITE_URL } from '@/lib/format';

// per request: a build-time copy (CI has no API) would list no products until the next revalidation
export const dynamic = 'force-dynamic';

type Href = Parameters<typeof getPathname>[0]['href'];

function entry(
  pathname: AppPathname,
  perLocale: Partial<Record<Locale, Record<string, string> | undefined>> | null,
  lastModified?: string,
  priority = 0.6,
  images?: string[],
): MetadataRoute.Sitemap {
  const locales = LOCALES.filter((l) => !perLocale || perLocale[l]);
  const url = (l: Locale) => {
    const params = perLocale?.[l];
    const href = (params ? { pathname, params } : pathname) as Href;
    return `${SITE_URL}${getPathname({ locale: l, href })}`;
  };
  const languages = Object.fromEntries([...locales.map((l) => [l, url(l)]), ...(locales.includes('de') ? [['x-default', url('de')]] : [])]);
  return locales.map((l) => ({
    url: url(l),
    // only real change dates (products, categories, pages); fixed pages get none instead of "now" on every crawl
    ...(lastModified ? { lastModified: new Date(lastModified) } : {}),
    changeFrequency: 'weekly',
    priority,
    alternates: { languages },
    ...(images?.length ? { images } : {}),
  }));
}

/** Sitemap with hreflang alternates for every locale (SEO plan). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const statics: Array<[AppPathname, number]> = [
    ['/', 1],
    ['/shop', 0.9],
    ['/unique', 0.8],
    ['/gifts', 0.8],
    ['/manufacturing', 0.7],
    ['/about', 0.6],
    ['/contact', 0.5],
    ['/faq', 0.5],
    ['/withdrawal', 0.3],
    ['/order-status', 0.3],
  ];
  const out: MetadataRoute.Sitemap = statics.flatMap(([p, prio]) => entry(p, null, undefined, prio));
  try {
    const [data, products] = await Promise.all([getSitemapData(), allProducts('de').catch(() => [])]);
    // product photos for Google Images (keyed by the German slug)
    const imagesBySlug = new Map(products.map((p) => [p.slug, p.images.slice(0, 5).map((i) => i.url)]));
    const params = (slugs: Partial<Record<Locale, string>>, key: string) =>
      Object.fromEntries(Object.entries(slugs).map(([l, s]) => [l, { [key]: s as string }]));
    for (const c of data.categories) out.push(...entry('/shop/[category]', params(c.slugs, 'category'), c.lastModified, 0.8));
    for (const p of data.products)
      out.push(...entry('/p/[slug]', params(p.slugs, 'slug'), p.lastModified, 0.8, p.slugs.de ? imagesBySlug.get(p.slugs.de) : undefined));
    for (const pg of data.pages) out.push(...entry('/[page]', params(pg.slugs, 'page'), pg.lastModified, 0.3));
  } catch {
    /* API unavailable at build: static entries only */
  }
  return out;
}
