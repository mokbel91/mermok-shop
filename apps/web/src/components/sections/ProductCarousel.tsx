'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProductListItemDto } from '@mermok/shared';
import { ProductCard } from '@/components/ui/ProductCard';

/**
 * Featured / related products carousel (FR-07, FR-22): arrows, dots, swipe
 * (native scroll-snap), keyboard accessible, centre card emphasised. Works in RTL.
 */
export function ProductCarousel({ products, emphasiseCentre = true }: { products: ProductListItemDto[]; emphasiseCentre?: boolean }) {
  const t = useTranslations('common.a11y');
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const total = Math.max(1, Math.round(el.scrollWidth / el.clientWidth));
    setPages(total);
    setPage(Math.min(total - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === 'rtl';
    el.scrollBy({ left: dir * el.clientWidth * (rtl ? -1 : 1), behavior: 'smooth' });
  };

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === 'rtl';
    el.scrollTo({ left: i * el.clientWidth * (rtl ? -1 : 1), behavior: 'smooth' });
  };

  return (
    <div style={{ position: 'relative' }}>
      <div
        ref={track}
        className="mk-carousel"
        onScroll={measure}
        role="region"
        aria-roledescription="carousel"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(getComputedStyle(e.currentTarget).direction === 'rtl' ? -1 : 1);
          if (e.key === 'ArrowLeft') go(getComputedStyle(e.currentTarget).direction === 'rtl' ? 1 : -1);
        }}
      >
        {products.map((p, i) => (
          <div className="mk-slide" key={p.id}>
            <ProductCard product={p} featured={emphasiseCentre && i === 1} />
          </div>
        ))}
      </div>
      {pages > 1 && (
        <>
          <button className="ib ibb hide-m mk-car-prev" type="button" aria-label={t('previous')} onClick={() => go(-1)}>
            <ChevronLeft size={20} strokeWidth={1.5} className="flip" aria-hidden />
          </button>
          <button className="ib ibb hide-m mk-car-next" type="button" aria-label={t('next')} onClick={() => go(1)}>
            <ChevronRight size={20} strokeWidth={1.5} className="flip" aria-hidden />
          </button>
          <div className="dots" style={{ marginTop: 32 }}>
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                type="button"
                className={i === page ? 'on' : undefined}
                aria-label={t('slide', { index: i + 1, total: pages })}
                aria-current={i === page}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
