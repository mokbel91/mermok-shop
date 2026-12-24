'use client';

import Image from 'next/image';
import { DELIVERY_DAYS } from '@mermok/shared';
import { ArrowLeft, Send } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { Locale, OrderDto } from '@mermok/shared';
import { Link, useRouter } from '@/i18n/navigation';
import { LEGAL_SLUGS } from '@/i18n/routing';
import { api, ApiError } from '@/lib/client-api';
import { usePrice } from '@/components/ui/Price';
import { useCheckoutGuard, validateAddress } from './AddressStep';
import { CheckoutStepper } from './CheckoutStepper';
import { clearCheckout, formatAddressLines, useCheckoutState } from './checkoutState';
import s from './checkout.module.css';

/** Step 3 – review & "Bestellanfrage senden" (FR-30, §312j BGB wording for Phase 1). */
export function ReviewStep({ vatRate }: { vatRate: number }) {
  const t = useTranslations('checkout.review');
  const tc = useTranslations('cart');
  const te = useTranslations('common.errors');
  const locale = useLocale() as Locale;
  const price = usePrice();
  const router = useRouter();
  const { cart, ready } = useCheckoutGuard();
  const { state, update, loaded } = useCheckoutState();
  const [accepted, setAccepted] = useState(false);
  const [newsletter, setNewsletter] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitted = useRef(false);

  useEffect(() => {
    if (!loaded || submitted.current) return;
    if (!state.email || Object.keys(validateAddress(state.shippingAddress, te)).length) router.replace('/checkout');
  }, [loaded, state.email, state.shippingAddress, router, te]);

  if (!ready || !cart || !loaded) {
    return <p className="body" role="status" style={{ paddingBlock: 64 }}>{t('loading')}</p>;
  }

  const express = cart.deliveryMethod === 'DHL_EXPRESS';
  const legal = (k: 'agb' | 'widerrufsbelehrung' | 'datenschutz') => ({
    pathname: '/[page]' as const,
    params: { page: LEGAL_SLUGS[k][locale] },
  });

  async function submit() {
    if (!accepted) {
      setTermsError(true);
      document.getElementById('co-terms')?.focus();
      return;
    }
    if (!cart) return;
    setSending(true);
    setError(null);
    const note = [state.cardMessage ? `${t('cardPrefix')}: ${state.cardMessage}` : '', state.note].filter(Boolean).join('\n\n');
    try {
      const order = await api<OrderDto>('/checkout/request', {
        locale,
        body: {
          email: state.email.trim(),
          locale,
          shippingAddress: { ...state.shippingAddress, country: 'DE' },
          billingSameAsShipping: state.billingSameAsShipping,
          billingAddress: state.billingSameAsShipping ? undefined : { ...state.billingAddress, country: 'DE' },
          deliveryMethod: cart.deliveryMethod,
          giftWrap: cart.giftWrap,
          customerType: state.customerType,
          vatId: state.customerType === 'BUSINESS' && state.vatId.trim() ? state.vatId.trim() : undefined,
          note,
          acceptTerms: true,
          newsletter,
        },
      });
      submitted.current = true;
      try {
        sessionStorage.setItem('mk_last_order_account', state.wantsAccount ? '1' : '');
      } catch {
        /* ignore */
      }
      clearCheckout();
      router.replace({ pathname: '/checkout/thank-you', query: { id: order.id } });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : te('generic'));
      setSending(false);
    }
  }

  return (
    <div className={s.layout}>
      <div className={s.main}>
        <CheckoutStepper current="review" />
        <div>
          <h1 className="h2">{t('title')}</h1>
          <p className="body muted" style={{ marginTop: 8 }}>
            {t('intro')}
          </p>
        </div>
        <div className="g2">
          <div className="sum" style={{ padding: 22 }}>
            <div className={s.boxHead}>
              <b>{t('addressTitle')}</b>
              <Link className="lnk" href="/checkout" style={{ fontSize: 14 }}>
                {t('change')}
              </Link>
            </div>
            <p className="sm">
              {formatAddressLines(state.shippingAddress).map((l) => (
                <span key={l} style={{ display: 'block' }}>
                  {l}
                </span>
              ))}
              <span style={{ display: 'block' }}>{t('germany')}</span>
              <span style={{ display: 'block' }}>{state.email}</span>
            </p>
            <p className="cap" style={{ marginTop: 8 }}>
              {state.billingSameAsShipping
                ? t('billingSame')
                : `${t('billingTitle')}: ${formatAddressLines(state.billingAddress).join(', ')}`}
            </p>
          </div>
          <div className="sum" style={{ padding: 22 }}>
            <div className={s.boxHead}>
              <b>{t('deliveryTitle')}</b>
              <Link className="lnk" href="/checkout/delivery" style={{ fontSize: 14 }}>
                {t('change')}
              </Link>
            </div>
            <p className="sm">
              {tc(`methods.${cart.deliveryMethod}`)} · {tc('delivery', DELIVERY_DAYS[express ? 'DHL_EXPRESS' : 'DHL_STANDARD'])}
              <br />
              {cart.totals.shippingCents === 0 ? tc('free') : price(cart.totals.shippingCents)}
              {cart.giftWrap && (
                <>
                  <br />
                  {tc('giftWrapLine')} · {price(cart.totals.giftWrapCents)}
                </>
              )}
            </p>
          </div>
        </div>

        <h2 className="h3">{t('items')}</h2>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {cart.lines.map((l) => (
            <li key={l.id} className={s.mini} style={{ borderBottom: '1px solid var(--color-line)', paddingBlock: 14 }}>
              <span className={s.miniImg}>{l.image && <Image src={l.image.url} alt="" width={64} height={64} />}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b className="serif" style={{ fontSize: 18 }}>
                  {l.name}
                </b>
                <br />
                <span className="cap">{[l.variantLabel, t('qty', { count: l.quantity })].filter(Boolean).join(' · ')}</span>
              </span>
              <b>{price(l.lineTotalCents)}</b>
            </li>
          ))}
        </ul>
        <div>
          <div className="sr">
            <span>{tc('subtotal', { count: cart.itemCount })}</span>
            <span>{price(cart.totals.subtotalCents)}</span>
          </div>
          <div className="sr">
            <span>{tc('shipping', { method: tc(`methods.${cart.deliveryMethod}`) })}</span>
            <span>{cart.totals.shippingCents === 0 ? tc('free') : price(cart.totals.shippingCents)}</span>
          </div>
          {cart.totals.giftWrapCents > 0 && (
            <div className="sr">
              <span>{tc('giftWrapLine')}</span>
              <span>{price(cart.totals.giftWrapCents)}</span>
            </div>
          )}
          <div className="st-tot">
            <span>{tc('total')}</span>
            <span>{price(cart.totals.totalCents)}</span>
          </div>
          <p className="cap" style={{ marginTop: 6 }}>
            {tc('vat', { rate: Math.round(vatRate * 100), amount: price(cart.totals.vatIncludedCents) })}
          </p>
        </div>

        <div className="fld">
          <label className="lbl" htmlFor="co-note">
            {t('note')}
          </label>
          <textarea id="co-note" className="inp" maxLength={800} placeholder={t('notePlaceholder')} value={state.note} onChange={(e) => update({ note: e.target.value })} style={{ height: 96 }} />
        </div>

        <div className="fld">
          <label className="chk">
            <input
              id="co-terms"
              type="checkbox"
              checked={accepted}
              required
              aria-required
              aria-invalid={termsError ? true : undefined}
              aria-describedby={termsError ? 'co-terms-err' : undefined}
              onChange={(e) => {
                setAccepted(e.target.checked);
                if (e.target.checked) setTermsError(false);
              }}
            />
            <span>
              {t.rich('terms', {
                agb: (c) => (
                  <Link href={legal('agb')} target="_blank">
                    {c}
                  </Link>
                ),
                cancel: (c) => (
                  <Link href={legal('widerrufsbelehrung')} target="_blank">
                    {c}
                  </Link>
                ),
              })}{' '}
              *
            </span>
          </label>
          {termsError && (
            <p className="err" id="co-terms-err" role="alert">
              {te('terms')}
            </p>
          )}
        </div>
        <label className="chk">
          <input type="checkbox" checked={newsletter} onChange={(e) => setNewsletter(e.target.checked)} />
          {t('newsletter')}
        </label>
        <p className="cap">{t.rich('privacy', { link: (c) => <Link href={legal('datenschutz')}>{c}</Link> })}</p>

        {error && (
          <p className="alert alert-err" role="alert">
            {error}
          </p>
        )}
        <p className="note">{t('nonBinding')}</p>
        <button type="button" className="btn btn-p btn-w" onClick={() => void submit()} disabled={sending}>
          {sending ? t('sending') : t('submit')} <Send size={18} strokeWidth={1.5} className="flip" aria-hidden />
        </button>
        <Link className="lnk" href="/checkout/delivery" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
          <ArrowLeft size={16} strokeWidth={1.5} className="flip" aria-hidden /> {t('back')}
        </Link>
      </div>
      <aside className={s.aside}>
        <div className="sum">
          <h2 className="h4">{t('nextTitle')}</h2>
          <ol className={s.nextList}>
            {[t('next1'), t('next2'), t('next3')].map((x, i) => (
              <li key={x} className="sm">
                <b>{i + 1}</b>
                {x}
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
