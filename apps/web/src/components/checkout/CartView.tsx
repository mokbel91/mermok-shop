'use client';

import Image from 'next/image';
import { DELIVERY_DAYS } from '@mermok/shared';
import { ArrowLeft, ArrowRight, Check, Info, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { useCart } from '@/components/providers/CartProvider';
import { usePrice } from '@/components/ui/Price';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import s from './checkout.module.css';

/** Full cart page (FR-24, FR-25; Cart / Mobile-Cart artboards). */
export function CartView({
  giftWrapCents,
  vatRate,
  trust,
}: {
  giftWrapCents: number;
  vatRate: number;
  trust: ReactNode;
}) {
  const t = useTranslations('cart');
  const tm = useTranslations('common.miniCart');
  const price = usePrice();
  const { cart, ready, busy, error, updateQuantity, removeLine, setOptions } = useCart();

  if (!ready) {
    return (
      <p className="body" role="status" style={{ paddingBlock: 64 }}>
        {t('loading')}
      </p>
    );
  }

  if (!cart || cart.lines.length === 0) {
    return (
      <div style={{ textAlign: 'center', paddingBlock: '48px 96px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <span className="tr">
          <span className="ic" style={{ width: 72, height: 72 }}>
            <ShoppingBag size={30} strokeWidth={1.5} aria-hidden />
          </span>
        </span>
        <h1 className="h1">{t('empty.title')}</h1>
        <p className="body" style={{ maxWidth: 460 }}>
          {t('empty.text')}
        </p>
        <Link className="btn btn-p" href="/shop">
          {t('empty.cta')} <ArrowRight size={18} strokeWidth={1.5} className="flip" aria-hidden />
        </Link>
      </div>
    );
  }

  const { totals } = cart;
  const progress = Math.min(100, Math.round((totals.subtotalCents / Math.max(1, totals.freeShippingThresholdCents)) * 100));
  const express = cart.deliveryMethod === 'DHL_EXPRESS';

  return (
    <>
      <h1 className="h1">
        {t('title')} <span className="muted">{t('count', { count: cart.itemCount })}</span>
      </h1>
      <div className={s.layout} style={{ paddingTop: 8 }}>
        <div className={s.main}>
          {error && (
            <p className="alert alert-err" role="alert">
              {error}
            </p>
          )}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--color-line)' }}>
            {cart.lines.map((l) => (
              <li key={l.id} className={s.line}>
                <div className={s.lineImg}>{l.image && <Image src={l.image.url} alt="" fill sizes="120px" style={{ objectFit: 'contain' }} />}</div>
                <div className={s.lineBody}>
                  <Link href={{ pathname: '/p/[slug]', params: { slug: l.slug } }} className="h4" style={{ color: 'var(--color-ink-900)', textDecoration: 'none' }}>
                    {l.name}
                  </Link>
                  {l.variantLabel && <span className="sm muted">{l.variantLabel}</span>}
                  <span className="sm" style={{ color: l.stock <= 3 ? 'var(--color-warning-700)' : 'var(--color-success-700)' }}>
                    {l.stock <= 3 ? tm('lowStock', { count: l.stock }) : tm('inStock')}
                  </span>
                  <span className="cap">{t('unitPrice', { price: price(l.unitPriceCents) })}</span>
                  <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
                    <QuantityStepper small value={l.quantity} max={Math.max(l.quantity, l.stock)} disabled={busy} onChange={(q) => void updateQuantity(l.id, q)} />
                    <button
                      className="lnk"
                      type="button"
                      style={{ fontSize: 13, display: 'inline-flex', gap: 6, alignItems: 'center' }}
                      onClick={() => void removeLine(l.id)}
                      aria-label={t('removeItem', { name: l.name })}
                    >
                      <Trash2 size={14} strokeWidth={1.5} aria-hidden /> {tm('remove')}
                    </button>
                  </div>
                </div>
                <b style={{ fontSize: 17 }}>{price(l.lineTotalCents)}</b>
              </li>
            ))}
          </ul>
          <div className={s.actions}>
            <Link className="lnk" href="/shop" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
              <ArrowLeft size={16} strokeWidth={1.5} className="flip" aria-hidden /> {tm('continue')}
            </Link>
            <label className="chk">
              <input type="checkbox" checked={cart.giftWrap} disabled={busy} onChange={(e) => void setOptions({ giftWrap: e.target.checked })} />
              {t('giftWrap', { price: price(giftWrapCents) })}
            </label>
          </div>
          <div className="hide-m">{trust}</div>
        </div>

        <aside className={s.aside} aria-labelledby="cart-summary">
          <div className="sum">
            <h2 className="h4" id="cart-summary">
              {t('summary')}
            </h2>
            <p className="sm" style={{ margin: '14px 0 8px', display: 'flex', gap: 8, alignItems: 'center' }}>
              {totals.amountToFreeShippingCents > 0 ? (
                <span>{t.rich('freeShippingAway', { amount: price(totals.amountToFreeShippingCents), b: (c) => <b>{c}</b> })}</span>
              ) : (
                <>
                  <Check size={16} strokeWidth={2} style={{ color: 'var(--color-success-700)' }} aria-hidden /> {t('freeShippingReached')}
                </>
              )}
            </p>
            <div className="bar" role="progressbar" aria-label={t('freeShippingProgress')} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${progress}%` }} />
            </div>
            <div style={{ marginTop: 18 }}>
              <div className="sr">
                <span>{t('subtotal', { count: cart.itemCount })}</span>
                <span>{price(totals.subtotalCents)}</span>
              </div>
              <div className="sr">
                <span>{t('shipping', { method: t(`methods.${cart.deliveryMethod}`) })}</span>
                <span>{totals.shippingCents === 0 ? t('free') : price(totals.shippingCents)}</span>
              </div>
              {totals.giftWrapCents > 0 && (
                <div className="sr">
                  <span>{t('giftWrapLine')}</span>
                  <span>{price(totals.giftWrapCents)}</span>
                </div>
              )}
            </div>
            <div className="st-tot">
              <span>{t('total')}</span>
              <span>{price(totals.totalCents)}</span>
            </div>
            <p className="cap" style={{ marginTop: 6 }}>
              {t('vat', { rate: Math.round(vatRate * 100), amount: price(totals.vatIncludedCents) })}
            </p>
            <p className="sm" style={{ marginTop: 14, display: 'flex', gap: 8, alignItems: 'center' }}>
              <Truck size={16} strokeWidth={1.5} aria-hidden /> {t('delivery', DELIVERY_DAYS[express ? 'DHL_EXPRESS' : 'DHL_STANDARD'])}
            </p>
            <Link className="btn btn-p btn-w" href="/checkout" style={{ marginTop: 18 }}>
              {t('checkout')} <ArrowRight size={18} strokeWidth={1.5} className="flip" aria-hidden />
            </Link>
            <div className="cap" style={{ marginTop: 14, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <Info size={16} strokeWidth={1.5} style={{ flex: 'none' }} aria-hidden />
              <span>{t('phase1Note')}</span>
            </div>
          </div>
        </aside>
        <div className="show-m" style={{ width: '100%' }}>
          {trust}
        </div>
      </div>
    </>
  );
}
