'use client';

import { SlidersHorizontal, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { Accordion } from '@/components/ui/Accordion';
import { useFocusTrap } from '@/components/layout/useFocusTrap';
import { FINISHES, HEIGHTS, toUrlQuery, type ShopFilters } from './shop-params';

interface Props {
  filters: ShopFilters;
  routeCategoryKey?: string;
  categories: Array<{ key: string; name: string; count: number }>;
  finishCounts: Record<string, number>;
  heightCounts: Record<string, number>;
  priceRange: { min: number; max: number };
  resultCount: number;
  activeCount: number;
}

/** Filter sidebar (desktop) and drawer (mobile) – FR-13. Filter state lives in the URL. */
export function ShopFiltersPanel(props: Props) {
  const t = useTranslations('shop');
  const [open, setOpen] = useState(false);
  const trap = useFocusTrap<HTMLDivElement>(open, () => setOpen(false));

  return (
    <>
      <aside className="hide-m" style={{ flex: '0 0 260px' }} aria-label={t('filters')}>
        <FilterBody {...props} />
      </aside>

      <div className="show-m" style={{ width: '100%' }}>
        <button className="chip" type="button" onClick={() => setOpen(true)} aria-expanded={open}>
          <SlidersHorizontal size={16} strokeWidth={1.5} aria-hidden /> {t('filtersCount', { count: props.activeCount })}
        </button>
      </div>

      {open && (
        <>
          <div className="scrim" onClick={() => setOpen(false)} aria-hidden />
          <div ref={trap} className="drawer drawer-start" role="dialog" aria-modal="true" aria-label={t('filters')}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--color-line)' }}>
              <h2 className="h3">{t('filters')}</h2>
              <button type="button" className="ib" aria-label={t('closeFilters')} onClick={() => setOpen(false)}>
                <X size={22} strokeWidth={1.5} aria-hidden />
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '8px 20px' }}>
              <FilterBody {...props} />
            </div>
            <div style={{ padding: 20, borderTop: '1px solid var(--color-line)' }}>
              <button type="button" className="btn btn-p btn-w" onClick={() => setOpen(false)}>
                {t('showResults', { count: props.resultCount })}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function FilterBody({ filters, routeCategoryKey, categories, finishCounts, heightCounts, priceRange }: Props) {
  const t = useTranslations('shop');
  const router = useRouter();
  const [pending, start] = useTransition();
  const locale = useLocale();
  // German/Arabic UI: "30 €"; English: "€30"
  const eur = (n: number) => (locale === 'en' ? `€${n}` : `${n} €`);
  const euros = (c?: number) => (c === undefined ? '' : String(Math.round(c / 100)));
  const [min, setMin] = useState(euros(filters.minPrice));
  const [max, setMax] = useState(euros(filters.maxPrice));
  const [priceError, setPriceError] = useState(false);
  // keep the inputs in step with the URL (chips, "clear all", back button)
  useEffect(() => {
    setMin(euros(filters.minPrice));
    setMax(euros(filters.maxPrice));
    setPriceError(false);
  }, [filters.minPrice, filters.maxPrice]);

  const apply = (patch: Partial<ShopFilters>) => {
    const next = { ...filters, ...patch };
    if (routeCategoryKey && !patch.categories) next.categories = [routeCategoryKey];
    start(() => router.replace({ pathname: '/shop', query: toUrlQuery(next) }, { scroll: false }));
  };
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const selectedCats = routeCategoryKey ? [routeCategoryKey] : filters.categories;

  const checkbox = (id: string, label: ReactNode, count: number, checked: boolean, onChange: () => void) => (
    // a value with no results cannot be picked (it would only lead to an empty page); a checked one can still be removed
    <label className="chk" style={{ fontSize: 14, ...(count === 0 && !checked ? { opacity: 0.45 } : {}) }} key={id}>
      <input type="checkbox" checked={checked} onChange={onChange} disabled={pending || (count === 0 && !checked)} />
      <span style={{ flex: 1 }}>{label}</span>
      <span className="cap">{count}</span>
    </label>
  );

  const toCents = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? undefined : Math.round(Number(v) * 100));

  return (
    <div aria-busy={pending}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <b style={{ fontSize: 15, display: 'flex', gap: 8, alignItems: 'center' }}>
          <SlidersHorizontal size={18} strokeWidth={1.5} aria-hidden /> {t('filters')}
        </b>
        <button
          type="button"
          className="lnk"
          style={{ fontSize: 13, background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
          onClick={() => {
            setMin('');
            setMax('');
            setPriceError(false);
            start(() => router.replace('/shop', { scroll: false }));
          }}
        >
          {t('clearAll')}
        </button>
      </div>
      <Accordion
        defaultOpen={['category', 'price', 'finish', 'height']}
        items={[
          {
            id: 'category',
            title: t('category'),
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {categories.map((c) =>
                  checkbox(`c-${c.key}`, c.name, c.count, selectedCats.includes(c.key), () => apply({ categories: toggle(selectedCats, c.key) })),
                )}
              </div>
            ),
          },
          {
            id: 'price',
            title: t('price'),
            content: (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const lo = toCents(min);
                  const hi = toCents(max);
                  if (lo !== undefined && hi !== undefined && lo > hi) {
                    setPriceError(true);
                    return;
                  }
                  setPriceError(false);
                  apply({ minPrice: lo, maxPrice: hi });
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <div style={{ display: 'flex', gap: 10 }}>
                  <label style={{ flex: 1 }}>
                    <span className="sr-only">{t('priceMin')}</span>
                    <input className="inp" inputMode="numeric" aria-invalid={priceError || undefined} value={min} onChange={(e) => setMin(e.target.value)} placeholder={eur(Math.floor(priceRange.min / 100))} style={{ height: 40 }} />
                  </label>
                  <label style={{ flex: 1 }}>
                    <span className="sr-only">{t('priceMax')}</span>
                    <input className="inp" inputMode="numeric" aria-invalid={priceError || undefined} value={max} onChange={(e) => setMax(e.target.value)} placeholder={eur(Math.ceil(priceRange.max / 100))} style={{ height: 40 }} />
                  </label>
                </div>
                {priceError && (
                  <p role="alert" className="err" style={{ margin: 0 }}>
                    {t('priceRangeError')}
                  </p>
                )}
                <button type="submit" className="btn btn-s btn-sm" disabled={pending}>
                  {t('apply')}
                </button>
              </form>
            ),
          },
          {
            id: 'finish',
            title: t('finish'),
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {FINISHES.map((f) =>
                  checkbox(`f-${f}`, t(`finishes.${f}`), finishCounts[f] ?? 0, filters.finishes.includes(f), () => apply({ finishes: toggle(filters.finishes, f) })),
                )}
              </div>
            ),
          },
          {
            id: 'height',
            title: t('height'),
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {HEIGHTS.map((h) =>
                  checkbox(`h-${h}`, t(`heights.${h}`), heightCounts[h] ?? 0, filters.heights.includes(h), () => apply({ heights: toggle(filters.heights, h) })),
                )}
              </div>
            ),
          },
        ]}
      />
      <div className="note" style={{ marginTop: 24 }}>
        <b>{t('customTitle')}</b>
        <br />
        {t('customText')} <Link href="/contact">{t('customLink')}</Link>
      </div>
    </div>
  );
}
