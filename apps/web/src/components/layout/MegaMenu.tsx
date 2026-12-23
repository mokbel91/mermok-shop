'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import type { CategoryDto, ProductListItemDto } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { usePrice } from '@/components/ui/Price';

/** Products mega-menu (FR-02): categories with thumbnails + a gift idea. */
export function MegaMenu({
  categories,
  giftProduct,
  onClose,
}: {
  categories: CategoryDto[];
  giftProduct?: ProductListItemDto | null;
  onClose: () => void;
}) {
  const t = useTranslations('common.mega');
  const price = usePrice();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <>
      <div
        id="mega-menu"
        className="hide-m"
        style={{
          position: 'absolute',
          insetInline: 0,
          top: '100%',
          background: 'var(--color-cream-50)',
          borderTop: '1px solid var(--color-line)',
          boxShadow: 'var(--shadow-raised)',
        }}
      >
        <div
          className="wrap"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1.3fr', gap: 40, paddingBlock: '36px 44px' }}
        >
          {categories.map((c) => {
            const subs = (t.raw(`sub.${c.key}`) as string[] | undefined) ?? [];
            return (
              <div key={c.id}>
                <Link
                  href={{ pathname: '/shop/[category]', params: { category: c.slug } }}
                  style={{ display: 'block', height: 140, borderRadius: 14, overflow: 'hidden', position: 'relative' }}
                  onClick={onClose}
                  tabIndex={-1}
                  aria-hidden
                >
                  {c.image && <Image src={c.image.url} alt="" fill sizes="280px" style={{ objectFit: 'cover' }} />}
                </Link>
                <h3 className="h4" style={{ marginTop: 14 }}>
                  <Link
                    href={{ pathname: '/shop/[category]', params: { category: c.slug } }}
                    style={{ color: 'inherit', textDecoration: 'none' }}
                    onClick={onClose}
                  >
                    {c.name}
                  </Link>
                </h3>
                <p className="cap" style={{ marginTop: 2 }}>
                  {t('pieces', { count: c.productCount })}
                </p>
                <ul className="sm" style={{ listStyle: 'none', padding: 0, margin: '10px 0 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {subs.map((s) => (
                    <li key={s}>
                      <Link
                        href={{ pathname: '/search', query: { q: s } }}
                        style={{ color: 'var(--color-ink-700)', textDecoration: 'none' }}
                        onClick={onClose}
                      >
                        {s}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {giftProduct && (
            <div className="panel" style={{ padding: 22, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p className="eyebrow" style={{ margin: 0 }}>
                {t('giftIdea')}
              </p>
              {giftProduct.images[0] && (
                <div style={{ position: 'relative', height: 150, borderRadius: 10, overflow: 'hidden' }}>
                  <Image src={giftProduct.images[0].url} alt="" fill sizes="300px" style={{ objectFit: 'contain' }} />
                </div>
              )}
              <b className="serif" style={{ fontSize: 20 }}>
                {giftProduct.name}
              </b>
              <Link className="lnk" href={{ pathname: '/p/[slug]', params: { slug: giftProduct.slug } }} onClick={onClose}>
                {t('shopNow', { price: price(giftProduct.priceCents) })}
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
