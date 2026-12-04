'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { CartDto } from '@mermok/shared';
import { usePrice } from '@/components/ui/Price';
import s from './checkout.module.css';

/** Compact order summary for the checkout aside (OrderSummary component). */
export function OrderSummaryAside({ cart, vatRate }: { cart: CartDto; vatRate: number }) {
  const t = useTranslations('checkout.summary');
  const tc = useTranslations('cart');
  const price = usePrice();
  const { totals } = cart;
  return (
    <div className="sum">
      <h2 className="h4" style={{ marginBottom: 12 }}>
        {t('title')}
      </h2>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderBottom: '1px solid var(--color-line)', paddingBottom: 12, marginBottom: 12 }}>
        {cart.lines.map((l) => (
          <li key={l.id} className={s.mini}>
            <span className={s.miniImg}>
              {l.image && <Image src={l.image.url} alt="" width={64} height={64} />}
              <span className={s.miniCount} aria-label={t('qty', { count: l.quantity })}>
                {l.quantity}
              </span>
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b className="serif" style={{ fontSize: 17, display: 'block' }}>
                {l.name}
              </b>
              {l.variantLabel && <span className="cap">{l.variantLabel}</span>}
            </span>
            <b>{price(l.lineTotalCents)}</b>
          </li>
        ))}
      </ul>
      <div className="sr">
        <span>{t('subtotal')}</span>
        <span>{price(totals.subtotalCents)}</span>
      </div>
      <div className="sr">
        <span>{t('shipping', { method: tc(`methods.${cart.deliveryMethod}`) })}</span>
        <span>{totals.shippingCents === 0 ? tc('free') : price(totals.shippingCents)}</span>
      </div>
      {totals.giftWrapCents > 0 && (
        <div className="sr">
          <span>{t('giftWrap')}</span>
          <span>{price(totals.giftWrapCents)}</span>
        </div>
      )}
      <div className="st-tot">
        <span>{t('total')}</span>
        <span>{price(totals.totalCents)}</span>
      </div>
      <p className="cap" style={{ marginTop: 6 }}>
        {tc('vat', { rate: Math.round(vatRate * 100), amount: price(totals.vatIncludedCents) })}
      </p>
    </div>
  );
}
