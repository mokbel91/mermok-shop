import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import {
  formatPrice,
  type Locale,
  type ProductListItemDto,
  type SiteSettingsDto,
} from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { LEGAL_SLUGS } from '@/i18n/routing';
import { getProducts, getSettings } from '@/lib/api';
import { SITE_URL } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { ProductCard } from '@/components/ui/ProductCard';
import { JsonLd } from '@/components/seo/JsonLd';

export const revalidate = 3600;

type Props = { params: Promise<{ locale: Locale }> };

/** Budget bands in cents; each section only renders when real products fall into it. */
const BANDS = [
  { key: 'under50', minPrice: undefined, maxPrice: 5000 },
  { key: 'from50', minPrice: 5000, maxPrice: 10000 },
  { key: 'from100', minPrice: 10000, maxPrice: undefined },
] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'content.gifts.meta' });
  return pageMetadata({
    locale,
    pathname: '/gifts',
    title: t('title'),
    description: t('description'),
  });
}

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    return fallback;
  }
}

/**
 * Gift guide (SEO: "Geschenkideen aus Kupfer", "Einweihungsgeschenk", "Hochzeitsgeschenk"…):
 * real products by budget, occasion ideas and answers to the usual gift questions – all crawlable HTML.
 */
export default async function GiftsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'content.gifts' });
  const empty = { items: [] as ProductListItemDto[], total: 0, page: 1, pageSize: 8 };
  const [settings, ...bands] = await Promise.all([
    safe<SiteSettingsDto | null>(getSettings(locale), null),
    ...BANDS.map((b) =>
      safe(
        getProducts(locale, {
          minPrice: b.minPrice,
          maxPrice: b.maxPrice,
          sort: 'featured',
          pageSize: 8,
          page: 1,
        }),
        empty,
      ),
    ),
  ]);
  const price = (c: number) => formatPrice(c, locale);
  const vars = {
    giftWrap: price(settings?.giftWrapCents ?? 490),
    threshold: price(settings?.freeShippingThresholdCents ?? 10000),
  };
  const shown = bands.flatMap((b) => b.items);
  const url = `${SITE_URL}/${locale}`;

  return (
    <>
      <section className="wrap">
        <Breadcrumbs items={[{ label: t('eyebrow') }]} locale={locale} />
        <div style={{ paddingBottom: 28, borderBottom: '1px solid var(--color-line)' }}>
          <p className="eyebrow">{t('eyebrow')}</p>
          <h1 className="h1">{t('title')}</h1>
          <p className="body muted" style={{ marginTop: 8, maxWidth: 720 }}>
            {t('intro')}
          </p>
        </div>

        {BANDS.map((b, i) =>
          bands[i].items.length === 0 ? null : (
            <section
              key={b.key}
              style={{ paddingBlock: '40px 8px' }}
              aria-labelledby={`gifts-${b.key}`}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: 16,
                  marginBottom: 20,
                }}
              >
                <h2 className="h2" id={`gifts-${b.key}`}>
                  {t(b.key)}
                </h2>
                <Link
                  className="lnk"
                  href={{
                    pathname: '/shop',
                    query: {
                      ...(b.minPrice ? { minPrice: String(b.minPrice) } : {}),
                      ...(b.maxPrice ? { maxPrice: String(b.maxPrice) } : {}),
                    },
                  }}
                >
                  {t('seeAll')} ({bands[i].total})
                </Link>
              </div>
              <ul className="g3" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {bands[i].items.map((p) => (
                  <li key={p.id}>
                    <ProductCard product={p} />
                  </li>
                ))}
              </ul>
            </section>
          ),
        )}
      </section>

      <section className="sec sec-alt" style={{ marginTop: 56 }}>
        <div className="wrap">
          <h2 className="h2">{t('occasionsTitle')}</h2>
          <div className="g3" style={{ marginTop: 24 }}>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="panel" style={{ padding: 24 }}>
                <h3 className="h3">{t(`occ${n}Title`)}</h3>
                <p className="body muted" style={{ marginTop: 8 }}>
                  {t(`occ${n}Text`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap" style={{ maxWidth: 820 }}>
          <h2 className="h2">{t('faqTitle')}</h2>
          <dl style={{ marginTop: 20 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                style={{ paddingBlock: 16, borderBottom: '1px solid var(--color-line)' }}
              >
                <dt className="h3" style={{ fontSize: 20 }}>
                  {t(`q${n}`)}
                </dt>
                <dd className="body muted" style={{ margin: '6px 0 0' }}>
                  {t(`a${n}`, vars)}
                  {n === 3 && (
                    <>
                      {' '}
                      <Link
                        href={{
                          pathname: '/[page]',
                          params: { page: LEGAL_SLUGS.widerrufsbelehrung[locale] },
                        }}
                      >
                        {t('withdrawalLink')}
                      </Link>
                    </>
                  )}
                  {n === 4 && (
                    <>
                      {' '}
                      <Link
                        href={{ pathname: '/[page]', params: { page: LEGAL_SLUGS.pflege[locale] } }}
                      >
                        {t('careLink')}
                      </Link>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {shown.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: t('title'),
            description: t('intro'),
            url: `${url}/${locale === 'de' ? 'geschenkideen' : 'gift-ideas'}`,
            inLanguage: locale,
            isPartOf: { '@id': `${SITE_URL}/#website` },
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: shown.map((p, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: `${url}/p/${p.slug}`,
                name: p.name,
              })),
            },
          }}
        />
      )}
    </>
  );
}
