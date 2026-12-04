'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import type { Paginated, ProductListItemDto } from '@mermok/shared';
import { api } from '@/lib/client-api';
import { ProductCard } from '@/components/ui/ProductCard';
import { PAGE_SIZE } from './shop-params';

/** 3-column grid (2 on mobile), 12 per page with "Load more" (FR-12). */
export function ProductGrid({ initial, total, query }: { initial: ProductListItemDto[]; total: number; query: string }) {
  const t = useTranslations('shop');
  const locale = useLocale();
  const [items, setItems] = useState(initial);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const shown = items.length;

  async function loadMore() {
    setLoading(true);
    try {
      const sep = query ? '&' : '?';
      const next = await api<Paginated<ProductListItemDto>>(`/products${query}${sep}page=${page + 1}&pageSize=${PAGE_SIZE}`, { locale });
      setItems((prev) => [...prev, ...next.items.filter((n) => !prev.some((p) => p.id === n.id))]);
      setPage((p) => p + 1);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <ul className="g3" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {items.map((p, i) => (
          <li key={p.id}>
            <ProductCard product={p} priority={i < 3} sizes="(max-width: 900px) 50vw, 300px" />
          </li>
        ))}
      </ul>
      <div style={{ textAlign: 'center', marginTop: 44, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <span className="cap" aria-live="polite">
          {t('seen', { shown, total })}
        </span>
        <div className="bar" style={{ width: 220 }} role="progressbar" aria-label={t('seen', { shown, total })} aria-valuemin={0} aria-valuemax={total} aria-valuenow={shown}>
          <i style={{ width: `${Math.round((shown / Math.max(1, total)) * 100)}%` }} />
        </div>
        {shown < total && (
          <button className="btn btn-s" type="button" onClick={loadMore} disabled={loading}>
            {loading ? t('loading') : t('loadMore')}
          </button>
        )}
      </div>
    </>
  );
}
