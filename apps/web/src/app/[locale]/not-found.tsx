import { Search } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { toLocale, type ProductListItemDto } from '@mermok/shared';
import { getPathname, Link } from '@/i18n/navigation';
import { getProducts } from '@/lib/api';
import { ProductCard } from '@/components/ui/ProductCard';
import { SectionTitle } from '@/components/ui/SectionTitle';
import styles from '@/components/content/content.module.css';

export const metadata = { robots: { index: false, follow: true } };

/** Localized 404 (FR-42): search, links home/shop and bestsellers. */
export default async function NotFound() {
  const locale = toLocale(await getLocale());
  const t = await getTranslations({ locale, namespace: 'content.notFound' });
  let products: ProductListItemDto[] = [];
  try {
    products = (await getProducts(locale, { featured: true, pageSize: 4 })).items;
  } catch {
    /* API unavailable – page still renders */
  }

  return (
    <>
      <title>{`${t('metaTitle')} | Mermok`}</title>
      <section className={`wrap ${styles.centered}`}>
        <b className={styles.big404} aria-hidden>
          404
        </b>
        <h1 className="h1">{t('title')}</h1>
        <p className="body muted" style={{ maxWidth: 480 }}>
          {t('text')}
        </p>
        <form role="search" action={getPathname({ locale, href: '/search' })} method="get" className={styles.searchPill}>
          <Search size={20} strokeWidth={1.5} aria-hidden />
          <input type="search" name="q" placeholder={t('searchPlaceholder')} aria-label={t('searchLabel')} />
        </form>
        <div style={{ display: 'flex', gap: 12, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link className="btn btn-p" href="/">
            {t('home')}
          </Link>
          <Link className="btn btn-s" href="/shop">
            {t('shop')}
          </Link>
        </div>
      </section>
      {products.length > 0 && (
        <section className="sec sec-alt">
          <div className="wrap">
            <SectionTitle eyebrow={t('popularEyebrow')} title={t('popularTitle')} />
            <div className="g4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
