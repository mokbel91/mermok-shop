'use client';

import Image from 'next/image';
import { CheckCircle2, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useCart } from '@/components/providers/CartProvider';
import { usePrice } from '@/components/ui/Price';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { useFocusTrap } from './useFocusTrap';

/** Mini-cart drawer (FR-19, FR-24, FR-25; State-MiniCart artboard). */
export function MiniCart() {
  const t = useTranslations('common.miniCart');
  const price = usePrice();
  const { cart, drawerOpen, closeDrawer, lastAdded, updateQuantity, removeLine, busy, error } = useCart();
  const ref = useFocusTrap<HTMLElement>(drawerOpen, closeDrawer);
  if (!drawerOpen) return null;

  const lines = cart?.lines ?? [];
  const totals = cart?.totals;
  const progress = totals
    ? Math.min(100, Math.round((totals.subtotalCents / Math.max(1, totals.freeShippingThresholdCents)) * 100))
    : 0;

  return (
    <>
      <div className="scrim" onClick={closeDrawer} aria-hidden />
      <aside ref={ref} className="drawer" role="dialog" aria-modal="true" aria-labelledby="mini-cart-title">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '22px 28px', borderBottom: '1px solid var(--color-line)' }}>
          <h2 className="h3" id="mini-cart-title">
            {t('title', { count: cart?.itemCount ?? 0 })}
          </h2>
          <button className="ib" type="button" aria-label={t('close')} onClick={closeDrawer}>
            <X size={22} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
        {lastAdded && (
          <p role="status" style={{ margin: 0, padding: '16px 28px', background: 'var(--color-success-100)', color: 'var(--color-success-700)', fontSize: 14, display: 'flex', gap: 8, alignItems: 'center' }}>
            <CheckCircle2 size={18} strokeWidth={1.5} aria-hidden /> {t('added', { name: lastAdded })}
          </p>
        )}
        {error && (
          <p role="alert" className="alert alert-err" style={{ margin: '12px 28px 0' }}>
            {error}
          </p>
        )}
        {lines.length === 0 ? (
          <div style={{ flex: 1, display: 'grid', placeItems: 'center', padding: 28, textAlign: 'center' }}>
            <div>
              <p className="body">{t('empty')}</p>
              <Link href="/shop" className="btn btn-s" style={{ marginTop: 20 }} onClick={closeDrawer}>
                {t('continue')}
              </Link>
            </div>
          </div>
        ) : (
          <>
            {totals && (
              <div style={{ padding: '16px 28px' }}>
                <p className="sm" style={{ marginBottom: 8 }}>
                  {totals.amountToFreeShippingCents > 0
                    ? t.rich('freeShippingAway', { amount: price(totals.amountToFreeShippingCents), b: (c) => <b>{c}</b> })
                    : t('freeShippingReached')}
                </p>
                <div className="bar" role="progressbar" aria-label={t('progressLabel')} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                  <i style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}
            <ul style={{ flex: 1, overflow: 'auto', padding: '0 28px', margin: 0, listStyle: 'none' }}>
              {lines.map((l) => (
                <li key={l.id} style={{ display: 'flex', gap: 20, padding: '22px 0', borderBottom: '1px solid var(--color-line)', alignItems: 'center' }}>
                  <div style={{ position: 'relative', width: 88, height: 88, borderRadius: 12, overflow: 'hidden', flex: 'none', background: 'var(--color-cream-200)' }}>
                    {l.image && <Image src={l.image.url} alt="" fill sizes="88px" style={{ objectFit: 'contain' }} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <Link href={{ pathname: '/p/[slug]', params: { slug: l.slug } }} className="h4" style={{ color: 'var(--color-ink-900)', textDecoration: 'none' }} onClick={closeDrawer}>
                      {l.name}
                    </Link>
                    {l.variantLabel && <span className="sm muted">{l.variantLabel}</span>}
                    <span className="sm" style={{ color: l.stock <= 3 ? 'var(--color-warning-700)' : 'var(--color-success-700)' }}>
                      {l.stock <= 3 ? t('lowStock', { count: l.stock }) : t('inStock')}
                    </span>
                    <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 8 }}>
                      <QuantityStepper small value={l.quantity} max={l.stock} disabled={busy} onChange={(q) => void updateQuantity(l.id, q)} />
                      <button className="lnk" type="button" style={{ fontSize: 13, display: 'inline-flex', gap: 6, alignItems: 'center' }} onClick={() => void removeLine(l.id)}>
                        <Trash2 size={14} strokeWidth={1.5} aria-hidden /> {t('remove')}
                      </button>
                    </div>
                  </div>
                  <b style={{ fontSize: 17 }}>{price(l.lineTotalCents)}</b>
                </li>
              ))}
            </ul>
            <div style={{ padding: '22px 28px', borderTop: '1px solid var(--color-line)', background: 'var(--color-surface)' }}>
              <div className="sr">
                <span>{t('subtotal')}</span>
                <b style={{ color: 'var(--color-ink-900)' }}>{price(totals?.subtotalCents ?? 0)}</b>
              </div>
              <p className="cap">{t('vatNote')}</p>
              <Link className="btn btn-p btn-w" href="/checkout" style={{ marginTop: 16 }} onClick={closeDrawer}>
                {t('checkout')}
              </Link>
              <Link className="btn btn-s btn-w" href="/cart" style={{ marginTop: 10 }} onClick={closeDrawer}>
                {t('viewCart')}
              </Link>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
