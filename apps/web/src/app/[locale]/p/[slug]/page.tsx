import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { AlertTriangle, Gift, Hammer, Hash, Hand, Layers, Palette, Ruler, Scale, Truck, UtensilsCrossed } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { formatPrice, type Locale, type ProductDetailDto } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { LEGAL_SLUGS } from '@/i18n/routing';
import { ApiNotFound, getProduct, getSettings } from '@/lib/api';
import { SITE_URL } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { LocaleAlternates } from '@/components/providers/LocaleAlternates';
import { JsonLd } from '@/components/seo/JsonLd';
import { Accordion } from '@/components/ui/Accordion';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { ProductBadge } from '@/components/ui/ProductBadge';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { ProductCarousel } from '@/components/sections/ProductCarousel';
import { ProductGallery } from '@/components/catalog/ProductGallery';
import { ProductProcess } from '@/components/catalog/ProductProcess';
import { ProductPurchase } from '@/components/catalog/ProductPurchase';
import styles from '@/components/catalog/catalog.module.css';
import { TrackView } from '@/components/ui/TrackView';
import { FreeShippingHint } from '@/components/catalog/FreeShippingHint';

type Props = { params: Promise<{ locale: Locale; slug: string }> };

async function load(locale: Locale, slug: string): Promise<ProductDetailDto> {
  try {
    return await getProduct(locale, decodeURIComponent(slug));
  } catch (e) {
    if (e instanceof ApiNotFound) notFound();
    throw e;
  }
}

const slugParams = (p: ProductDetailDto) =>
  Object.fromEntries(Object.entries(p.slugs).map(([l, s]) => [l, { slug: s as string }]));

/** Cut at a word boundary – no half words in search snippets. */
function clip(text: string, max: number) {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, flat.lastIndexOf(' ', max - 1)).replace(/[,;:.–-]+$/, '')}…`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = await load(locale, slug);
  const meta = pageMetadata({
    locale,
    pathname: '/p/[slug]',
    params: slugParams(p),
    title: p.seoTitle?.replace(/\s*\|\s*Mermok$/, '') || p.name,
    description: p.seoDescription || p.subtitle || clip(p.description, 155),
    image: p.images[0]?.url,
  });
  return {
    ...meta,
    other: {
      'product:price:amount': (p.priceCents / 100).toFixed(2),
      'product:price:currency': 'EUR',
      'product:availability': p.stock > 0 ? 'in stock' : 'out of stock',
      'product:brand': 'Mermok',
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const [p, settings, t, tc] = await Promise.all([
    load(locale, slug),
    getSettings(locale),
    getTranslations({ locale, namespace: 'product' }),
    getTranslations({ locale, namespace: 'common' }),
  ]);
  const price = (c: number) => formatPrice(c, locale);
  const shippingHref = { pathname: '/[page]' as const, params: { page: LEGAL_SLUGS.versand[locale] } };
  // same number style as the prices: "42,5 cm" (German and Arabic), "42.5 cm" (English)
  const num = (n: number) => new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'de-DE', { maximumFractionDigits: 1 }).format(n);
  const dims =
    p.heightCm && p.widthCm
      ? p.depthCm
        ? t('dimsDepth', { h: num(p.heightCm), w: num(p.widthCm), d: num(p.depthCm) })
        : t('dims', { h: num(p.heightCm), w: num(p.widthCm) })
      : null;
  const decorOnly = !p.foodSafe && p.category?.key === 'table-kitchen';
  const url = `${SITE_URL}/${locale}/p/${encodeURIComponent(p.slug)}`;

  const specs = [
    { icon: Layers, label: t('specs.material'), value: p.material },
    dims && { icon: Ruler, label: t('specs.dimensions'), value: dims },
    p.finish && { icon: Palette, label: t('specs.finish'), value: p.finish },
    p.manufacturing && { icon: Hammer, label: t('specs.manufacturing'), value: p.manufacturing },
    p.weightG && { icon: Scale, label: t('specs.weight'), value: t('weightValue', { g: num(p.weightG) }) },
    p.sku && { icon: Hash, label: t('specs.sku'), value: p.sku },
  ].filter(Boolean) as Array<{ icon: typeof Layers; label: string; value: string }>;

  return (
    <>
      <LocaleAlternates params={slugParams(p)} />
      <TrackView productId={p.id} />
      <section className="wrap">
        <Breadcrumbs
          locale={locale}
          items={[
            { label: t('products'), href: '/shop', url: `${SITE_URL}/${locale}/shop` },
            ...(p.category
              ? [{ label: p.category.name, href: { pathname: '/shop/[category]' as const, params: { category: p.category.slug } }, url: `${SITE_URL}/${locale}/shop/${p.category.slug}` }]
              : []),
            { label: p.name },
          ]}
        />
      </section>

      <section className="wrap" style={{ paddingBottom: 72 }}>
        <div className={styles.pdp}>
          <ProductGallery images={p.images} name={p.name} badge={<ProductBadge badge={p.badge} stock={p.stock} />} />
          <div>
            <span className="badge">
              <Hand size={14} strokeWidth={1.5} aria-hidden /> {tc('product.badge.HANDMADE')}
            </span>
            <h1 className="h1" style={{ marginTop: 16 }}>
              {p.name}
            </h1>
            {p.subtitle && (
              <p className="subtitle" style={{ margin: '8px 0 0' }}>
                {p.subtitle}
              </p>
            )}
            <ProductPurchase
              product={p}
              priceNote={
                <>
                  {t('inclVat')} <Link href={shippingHref}>{t('shipping')}</Link>
                </>
              }
            />
            <ul className={styles.specs}>
              {specs.map(({ icon: Icon, label, value }) => (
                <li key={label}>
                  <Icon size={20} strokeWidth={1.5} style={{ color: 'var(--color-copper-500)', flex: 'none' }} aria-hidden />
                  <b>{label}</b>
                  <span style={{ color: 'var(--color-ink-700)' }}>{value}</span>
                </li>
              ))}
              {p.foodSafe && (
                <li>
                  <UtensilsCrossed size={20} strokeWidth={1.5} style={{ color: 'var(--color-success-700)' }} aria-hidden />
                  <span>{t('foodSafe')}</span>
                </li>
              )}
              {decorOnly && (
                <li>
                  <AlertTriangle size={20} strokeWidth={1.5} style={{ color: 'var(--color-warning-700)' }} aria-hidden />
                  <span style={{ color: 'var(--color-warning-700)' }}>{t('decorOnly')}</span>
                </li>
              )}
            </ul>

            <div className={styles.infoPanel}>
              <div>
                <Truck size={20} strokeWidth={1.5} aria-hidden style={{ flex: 'none' }} />
                <span className="sm">
                  <b style={{ color: 'var(--color-ink-900)' }}>{t('delivery')}</b>
                  <br />
                  {t('deliveryText')}
                </span>
              </div>
              <div>
                <Truck size={20} strokeWidth={1.5} aria-hidden style={{ flex: 'none', visibility: 'hidden' }} />
                <span className="sm">
                  <b style={{ color: 'var(--color-ink-900)' }}>{t('freeShipping')}</b>
                  <br />
                  <FreeShippingHint productId={p.id} priceCents={p.priceCents} thresholdCents={settings.freeShippingThresholdCents} locale={locale} />
                </span>
              </div>
              <div>
                <Gift size={20} strokeWidth={1.5} aria-hidden style={{ flex: 'none' }} />
                <span className="sm">
                  <b style={{ color: 'var(--color-ink-900)' }}>{t('giftWrap')}</b>
                  <br />
                  {t('giftWrapText', { amount: price(settings.giftWrapCents) })}
                </span>
              </div>
            </div>

            <div style={{ marginTop: 24 }}>
              <Accordion
                defaultOpen={['description']}
                items={[
                  { id: 'description', title: t('acc.description'), content: <p style={{ margin: 0 }}>{p.description}</p> },
                  ...(p.care ? [{ id: 'care', title: t('acc.care'), content: <p style={{ margin: 0 }}>{p.care}</p> }] : []),
                  {
                    id: 'shipping',
                    title: t('acc.shipping'),
                    content: (
                      <p style={{ margin: 0 }}>
                        {t('shippingText', { amount: price(settings.freeShippingThresholdCents) })}{' '}
                        <Link href={shippingHref}>{t('shippingLink')}</Link> ·{' '}
                        <Link href={{ pathname: '/[page]', params: { page: LEGAL_SLUGS.widerrufsbelehrung[locale] } }}>{t('withdrawalLink')}</Link>
                      </p>
                    ),
                  },
                  ...(p.safetyInfo ? [{ id: 'safety', title: t('acc.safety'), content: <p style={{ margin: 0 }}>{p.safetyInfo}</p> }] : []),
                ]}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Manufacturing process (FR-21): product-specific steps only – no shared site-wide video here */}
      {p.processSteps?.length > 0 && (
        <section className="sec" style={{ paddingTop: 24 }}>
          <div className="wrap">
            <ProductProcess steps={p.processSteps} eyebrow={t('making.eyebrow')} title={t('making.title')} />
          </div>
        </section>
      )}

      {/* Related (FR-22) */}
      {p.related.length > 0 && (
        <section className="sec sec-alt">
          <div className="wrap">
            <SectionTitle eyebrow={t('related.eyebrow')} title={t('related.title')} />
            <ProductCarousel products={p.related} emphasiseCentre={false} />
          </div>
        </section>
      )}

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          '@id': `${url}#product`,
          url,
          name: p.name,
          description: p.description,
          sku: p.sku,
          image: p.images.map((i) => i.url),
          brand: { '@type': 'Brand', name: 'Mermok' },
          manufacturer: { '@id': `${SITE_URL}/#organization` },
          material: p.material,
          ...(p.category ? { category: p.category.name } : {}),
          ...(p.weightG ? { weight: { '@type': 'QuantitativeValue', value: p.weightG, unitCode: 'GRM' } } : {}),
          ...(p.heightCm ? { height: { '@type': 'QuantitativeValue', value: p.heightCm, unitCode: 'CMT' } } : {}),
          ...(p.widthCm ? { width: { '@type': 'QuantitativeValue', value: p.widthCm, unitCode: 'CMT' } } : {}),
          offers: {
            '@type': 'Offer',
            url,
            priceCurrency: 'EUR',
            price: (p.priceCents / 100).toFixed(2),
            availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
            seller: { '@type': 'Organization', name: 'Mermok' },
            shippingDetails: {
              '@type': 'OfferShippingDetails',
              shippingRate: {
                '@type': 'MonetaryAmount',
                value: ((p.priceCents >= settings.freeShippingThresholdCents ? 0 : settings.shippingStandardCents) / 100).toFixed(2),
                currency: 'EUR',
              },
              shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'DE' },
              deliveryTime: {
                '@type': 'ShippingDeliveryTime',
                handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' },
                transitTime: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 3, unitCode: 'DAY' },
              },
            },
            hasMerchantReturnPolicy: {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'DE',
              returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
              merchantReturnDays: 14,
              returnMethod: 'https://schema.org/ReturnByMail',
            },
          },
        }}
      />
    </>
  );
}
