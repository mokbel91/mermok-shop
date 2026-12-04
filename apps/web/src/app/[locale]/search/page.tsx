import type { Metadata } from 'next';
import { SearchX } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { getCategories, getProducts } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { SearchBox } from '@/components/catalog/SearchBox';
import { ProductCard } from '@/components/ui/ProductCard';

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'shop.search' });
  return pageMetadata({ locale, pathname: '/search', title: t('metaTitle'), noindex: true });
}

export default async function SearchPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? '';
  const t = await getTranslations({ locale, namespace: 'shop.search' });
  const [results, categories] = await Promise.all([
    q ? getProducts(locale, { q, pageSize: 48 }) : Promise.resolve(null),
    getCategories(locale),
  ]);
  const lc = q.toLowerCase();
  const matchingCats = q ? categories.filter((c) => c.name.toLowerCase().includes(lc) || c.key.includes(lc) || results?.items.some((p) => p.category?.key === c.key)) : [];
  const popular = t.raw('popularTerms') as string[];

  return (
    <>
      <section style={{ background: 'var(--color-cream-100)', paddingBlock: 40 }}>
        <div className="wrap" style={{ maxWidth: 880 }}>
          <SearchBox initial={q} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 16 }}>
            <span className="cap">{t('popular')}</span>
            {popular.map((term) => (
              <Link key={term} className="chip" href={{ pathname: '/search', query: { q: term } }}>
                {term}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap" style={{ paddingBlock: '40px 88px' }}>
        {!q ? (
          <h1 className="h2">{t('prompt')}</h1>
        ) : results && results.total > 0 ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 28 }}>
              <h1 className="h2" aria-live="polite">
                {t('title', { count: results.total, q })}
              </h1>
            </div>
            <ul className="g4" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {results.items.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
            {matchingCats.length > 0 && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 40 }}>
                <span className="sm muted">{t('categories')}</span>
                {matchingCats.map((c) => (
                  <Link key={c.id} className="chip" href={{ pathname: '/shop/[category]', params: { category: c.slug } }}>
                    {c.name} ({c.productCount})
                  </Link>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="panel" style={{ padding: '48px 32px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <span style={{ color: 'var(--color-copper-500)' }}>
              <SearchX size={40} strokeWidth={1.5} aria-hidden />
            </span>
            <h1 className="h3">{t('noResultsTitle', { q })}</h1>
            <p className="body muted" style={{ maxWidth: 520 }}>
              {t('noResultsText')}
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
              <Link className="btn btn-p btn-sm" href="/shop">
                {t('browse')}
              </Link>
              <Link className="btn btn-s btn-sm" href="/contact">
                {t('customRequest')}
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
