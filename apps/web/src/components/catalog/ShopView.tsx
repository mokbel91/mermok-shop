import { X } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { formatPrice, type CategoryDto, type Locale } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { getFacets, getProducts } from '@/lib/api';
import { Breadcrumbs, type Crumb } from '@/components/ui/Breadcrumbs';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_URL } from '@/lib/format';
import { ProductGrid } from './ProductGrid';
import { ShopFiltersPanel } from './ShopFiltersPanel';
import { SortSelect } from './SortSelect';
import { activeCount, PAGE_SIZE, toApiQuery, toUrlQuery, type ShopFilters } from './shop-params';
import { toQueryString } from '@/lib/api';

/** Shop listing (FR-12–FR-15) for /shop and /shop/[category]. */
export async function ShopView({
  locale,
  filters,
  categories,
  routeCategory,
}: {
  locale: Locale;
  filters: ShopFilters;
  categories: CategoryDto[];
  routeCategory?: CategoryDto;
}) {
  const t = await getTranslations({ locale, namespace: 'shop' });
  const apiQuery = toApiQuery(filters, routeCategory?.key);
  const [page, facets, allFacets] = await Promise.all([
    getProducts(locale, { ...apiQuery, pageSize: PAGE_SIZE, page: 1 }),
    getFacets(locale, apiQuery),
    getFacets(locale, {}),
  ]);
  const isGifts = !routeCategory && filters.maxPrice === 5000 && filters.minPrice === undefined && activeCount(filters) === 1;
  // one category picked in the filter panel reads like its category page (heading + breadcrumb)
  const shownCategory = routeCategory ?? (filters.categories.length === 1 ? categories.find((c) => c.key === filters.categories[0]) : undefined);
  const title = shownCategory?.name ?? (isGifts ? t('giftsTitle') : t('title'));
  const count = activeCount(filters, routeCategory?.key);

  // Active filter chips as links that remove one filter each.
  const base = toUrlQuery(filters);
  const without = (patch: Partial<ShopFilters>) => ({ pathname: '/shop' as const, query: toUrlQuery({ ...filters, ...patch }) });
  const chips: Array<{ label: string; href: ReturnType<typeof without> | '/shop' }> = [];
  if (routeCategory) chips.push({ label: routeCategory.name, href: { pathname: '/shop', query: base } });
  for (const key of filters.categories) {
    const c = categories.find((x) => x.key === key);
    if (c) chips.push({ label: c.name, href: without({ categories: filters.categories.filter((k) => k !== key) }) });
  }
  for (const f of filters.finishes) chips.push({ label: t(`finishes.${f as 'natural'}`), href: without({ finishes: filters.finishes.filter((x) => x !== f) }) });
  for (const h of filters.heights) chips.push({ label: t(`heights.${h as 'lt20'}`), href: without({ heights: filters.heights.filter((x) => x !== h) }) });
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    chips.push({
      label: t('priceChip', {
        min: formatPrice(filters.minPrice ?? facets.minPriceCents, locale),
        max: formatPrice(filters.maxPrice ?? facets.maxPriceCents, locale),
      }),
      href: without({ minPrice: undefined, maxPrice: undefined }),
    });
  }

  const crumbs: Crumb[] = shownCategory
    ? [{ label: t('title'), href: '/shop' }, { label: shownCategory.name }]
    : [{ label: t('title') }];

  const chipHref = (c?: CategoryDto) =>
    c ? { pathname: '/shop/[category]' as const, params: { category: c.slug } } : ('/shop' as const);

  return (
    <>
      <section className="wrap">
        <Breadcrumbs items={crumbs} locale={locale} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap', paddingBottom: 28, borderBottom: '1px solid var(--color-line)' }}>
          <div>
            <h1 className="h1">{title}</h1>
            <p className="body muted" style={{ marginTop: 8 }}>
              {t('subtitle', { count: page.total })}
            </p>
          </div>
          <nav aria-label={t('category')} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/shop" className={`chip ${!routeCategory && !isGifts && !filters.categories.length ? 'chip-on' : ''}`} aria-current={!routeCategory && !isGifts ? 'page' : undefined}>
              {t('all')}
            </Link>
            {categories.map((c) => (
              <Link key={c.id} href={chipHref(c)} className={`chip ${routeCategory?.id === c.id ? 'chip-on' : ''}`} aria-current={routeCategory?.id === c.id ? 'page' : undefined}>
                {c.name}
              </Link>
            ))}
            <Link href={{ pathname: '/shop', query: { maxPrice: '5000' } }} className={`chip ${isGifts ? 'chip-on' : ''}`}>
              {t('gifts')}
            </Link>
          </nav>
        </div>
      </section>

      <section className="wrap" style={{ paddingTop: 28, paddingBottom: 88, display: 'flex', gap: 40, flexWrap: 'wrap' }}>
        <ShopFiltersPanel
          filters={filters}
          routeCategoryKey={routeCategory?.key}
          categories={categories.map((c) => ({ key: c.key, name: c.name, count: facets.counts.category[c.key] ?? 0 }))}
          finishCounts={facets.counts.finish}
          heightCounts={facets.counts.height}
          priceRange={{ min: allFacets.minPriceCents, max: allFacets.maxPriceCents }}
          resultCount={page.total}
          activeCount={count}
        />
        <div style={{ flex: '999 1 560px', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
            <span className="sm muted" aria-live="polite">
              {t('showing', { shown: Math.min(PAGE_SIZE, page.total), total: page.total })}
            </span>
            <SortSelect value={filters.sort} />
          </div>
          {chips.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20, alignItems: 'center' }} aria-label={t('activeFilters')} role="group">
              {chips.map((c) => (
                <Link key={c.label} href={c.href} className="chip" aria-label={t('removeFilter', { label: c.label })}>
                  {c.label} <X size={14} strokeWidth={1.5} aria-hidden />
                </Link>
              ))}
              <Link href="/shop" className="lnk" style={{ fontSize: 13 }}>
                {t('clearAll')}
              </Link>
            </div>
          )}
          {page.total === 0 ? (
            <div className="panel" style={{ padding: 40, textAlign: 'center' }}>
              <p className="body">{t('empty')}</p>
              <Link href="/shop" className="btn btn-s btn-sm" style={{ marginTop: 16 }}>
                {t('clearAll')}
              </Link>
            </div>
          ) : (
            <ProductGrid
              key={toQueryString(apiQuery as Record<string, unknown>)}
              initial={page.items}
              total={page.total}
              query={toQueryString(apiQuery as Record<string, unknown>)}
            />
          )}
        </div>
      </section>
      {/* only on the indexable, unfiltered listing (same rule as its noindex) */}
      {activeCount(filters) === 0 && filters.sort === 'featured' && page.items.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: title,
            url: routeCategory ? `${SITE_URL}/${locale}/shop/${routeCategory.slug}` : `${SITE_URL}/${locale}/shop`,
            inLanguage: locale,
            isPartOf: { '@id': `${SITE_URL}/#website` },
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: page.total,
              itemListElement: page.items.map((p, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: `${SITE_URL}/${locale}/p/${p.slug}`,
                name: p.name,
              })),
            },
          }}
        />
      )}
    </>
  );
}
