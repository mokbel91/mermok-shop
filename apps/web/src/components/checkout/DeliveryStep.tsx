'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { formatDate, type DeliveryMethod, type DeliveryOptionDto, type Locale } from '@mermok/shared';
import { Link, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/client-api';
import { useCart } from '@/components/providers/CartProvider';
import { usePrice } from '@/components/ui/Price';
import { useCheckoutGuard, validateAddress } from './AddressStep';
import { CheckoutStepper } from './CheckoutStepper';
import { addBusinessDays, formatAddressLines, useCheckoutState } from './checkoutState';
import { OrderSummaryAside } from './OrderSummaryAside';
import s from './checkout.module.css';

/** Step 2 – delivery method & gift options (FR-29, FR-23). */
export function DeliveryStep({
  vatRate,
  giftWrapCents,
  shippingStandardCents,
}: {
  vatRate: number;
  giftWrapCents: number;
  shippingStandardCents: number;
}) {
  const t = useTranslations('checkout.delivery');
  const tc = useTranslations('cart');
  const te = useTranslations('common.errors');
  const locale = useLocale() as Locale;
  const price = usePrice();
  const router = useRouter();
  const { cart, ready } = useCheckoutGuard();
  const { setOptions, busy, error } = useCart();
  const { state, update, loaded } = useCheckoutState();
  const [options, setOptionsList] = useState<DeliveryOptionDto[] | null>(null);
  const subtotal = cart?.totals.subtotalCents ?? 0;

  // Address must be complete before this step.
  useEffect(() => {
    if (!loaded) return;
    if (!state.email || Object.keys(validateAddress(state.shippingAddress, te)).length) router.replace('/checkout');
  }, [loaded, state.email, state.shippingAddress, router, te]);

  useEffect(() => {
    if (!cart) return;
    api<DeliveryOptionDto[]>('/cart/delivery-options', { locale })
      .then(setOptionsList)
      .catch(() => setOptionsList([]));
  }, [cart, subtotal, locale]);

  if (!ready || !cart || !loaded || !options) {
    return <p className="body" role="status" style={{ paddingBlock: 64 }}>{t('loading')}</p>;
  }

  const eta = (o: DeliveryOptionDto) => {
    const now = new Date();
    const fmt = (d: Date) => formatDate(d, locale, { weekday: 'short', day: 'numeric', month: 'short' });
    return t('eta', {
      min: o.etaDaysMin,
      max: o.etaDaysMax,
      from: fmt(addBusinessDays(now, o.etaDaysMin)),
      to: fmt(addBusinessDays(now, o.etaDaysMax)),
    });
  };

  const choose = (m: DeliveryMethod) => {
    if (m !== cart.deliveryMethod) void setOptions({ deliveryMethod: m });
  };

  return (
    <div className={s.layout}>
      <div className={s.main}>
        <CheckoutStepper current="delivery" />
        <div className="sum" style={{ padding: '18px 22px', display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center' }}>
          <span className="sm">
            <b style={{ color: 'var(--color-ink-900)' }}>{t('shipTo')}</b>
            <br />
            {[...formatAddressLines(state.shippingAddress), state.email].join(' · ')}
          </span>
          <Link className="lnk" href="/checkout">
            {t('change')}
          </Link>
        </div>
        <h1 className="h2">{t('title')}</h1>
        {error && (
          <p className="alert alert-err" role="alert">
            {error}
          </p>
        )}
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <legend className="sr-only">{t('title')}</legend>
          {options.map((o) => (
            <label key={o.method} className="rc">
              <span style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <input
                  type="radio"
                  name="delivery"
                  value={o.method}
                  checked={cart.deliveryMethod === o.method}
                  disabled={busy}
                  onChange={() => choose(o.method)}
                  style={{ marginTop: 3 }}
                />
                <span>
                  <b>{o.label}</b>
                  <br />
                  <span className="sm muted">{eta(o)}</span>
                </span>
              </span>
              <b style={{ whiteSpace: 'nowrap' }}>
                {o.priceCents === 0 ? (
                  <>
                    {tc('free')}{' '}
                    {o.method === 'DHL_STANDARD' && (
                      <s className="muted" style={{ fontWeight: 400 }}>
                        {price(shippingStandardCents)}
                      </s>
                    )}
                  </>
                ) : (
                  price(o.priceCents)
                )}
              </b>
            </label>
          ))}
        </fieldset>
        <h2 className="h3">{t('giftTitle')}</h2>
        <label className="chk">
          <input type="checkbox" checked={cart.giftWrap} disabled={busy} onChange={(e) => void setOptions({ giftWrap: e.target.checked })} />
          {t('giftWrap', { price: price(giftWrapCents) })}
        </label>
        {cart.giftWrap && (
          <div className="fld">
            <label className="lbl" htmlFor="co-card">
              {t('cardMessage')}
            </label>
            <textarea
              id="co-card"
              className="inp"
              maxLength={200}
              placeholder={t('cardPlaceholder')}
              value={state.cardMessage}
              onChange={(e) => update({ cardMessage: e.target.value })}
              style={{ height: 96 }}
            />
          </div>
        )}
        <div className={s.actions} style={{ marginTop: 8 }}>
          <Link className="lnk" href="/checkout" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
            <ArrowLeft size={16} strokeWidth={1.5} className="flip" aria-hidden /> {t('back')}
          </Link>
          <Link className="btn btn-p btn-wm" href="/checkout/review" aria-disabled={busy}>
            {t('continue')} <ArrowRight size={18} strokeWidth={1.5} className="flip" aria-hidden />
          </Link>
        </div>
      </div>
      <aside className={s.aside}>
        <OrderSummaryAside cart={cart} vatRate={vatRate} />
      </aside>
    </div>
  );
}
