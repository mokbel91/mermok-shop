import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@mermok/shared';
import { getProducts, toQueryString } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { PAGE_SIZE } from '@/components/catalog/shop-params';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ locale: Locale }> };

/** One-of-a-kind pieces: every product marked "Unikat" in the admin appears here. */
const QUERY = { unique: true };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'shop.unique' });
  return pageMetadata({ locale, pathname: '/unique', title: t('metaTitle'), description: t('metaDescription') });
}

export default async function UniquePiecesPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'shop.unique' });
  const page = await getProducts(locale, { ...QUERY, pageSize: PAGE_SIZE, page: 1 });
  return (
    <section className="wrap">
      <Breadcrumbs items={[{ label: t('title') }]} locale={locale} />
      <div style={{ paddingBottom: 28, borderBottom: '1px solid var(--color-line)' }}>
        <p className="eyebrow">{t('eyebrow')}</p>
        <h1 className="h1">{t('title')}</h1>
        <p className="body muted" style={{ marginTop: 8, maxWidth: 640 }}>
          {t('intro')}
        </p>
      </div>
      <div style={{ paddingBlock: '32px 80px' }}>
        {page.total === 0 ? (
          <div className="panel" style={{ padding: 40, textAlign: 'center' }}>
            <p className="body">{t('empty')}</p>
          </div>
        ) : (
          <ProductGrid initial={page.items} total={page.total} query={toQueryString(QUERY)} />
        )}
      </div>
    </section>
  );
}
