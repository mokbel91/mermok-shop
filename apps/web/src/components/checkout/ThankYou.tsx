'use client';

import { Check, CheckCircle2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { formatDate, type Locale, type OrderDto, type OrderStatus } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/client-api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useCart } from '@/components/providers/CartProvider';
import { usePrice } from '@/components/ui/Price';
import { formatAddressLines } from './checkoutState';
import s from './checkout.module.css';
import { PASSWORD_MIN } from '@/components/account/AuthForms';

/** How many timeline steps (sent → confirmed → paid → shipped) the order status has reached. */
const STEPS_DONE: Record<OrderStatus, number> = {
  NEW: 1,
  CONFIRMED: 2,
  AWAITING_PAYMENT: 2,
  PAID: 3,
  SHIPPED: 4,
  COMPLETED: 4,
  CANCELLED: 1,
};

/** Confirmation page (FR-32) with optional account creation (FR-27). */
export function ThankYou({ contactEmail, vatRate }: { contactEmail: string; vatRate: number }) {
  const t = useTranslations('checkout.thanks');
  const tc = useTranslations('cart');
  const te = useTranslations('common.errors');
  const locale = useLocale() as Locale;
  const price = usePrice();
  const id = useSearchParams().get('id');
  const { refresh } = useCart();
  const { customer, register } = useAuth();
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [wantsAccount, setWantsAccount] = useState(false);

  useEffect(() => {
    void refresh(); // the server emptied the cart
    try {
      setWantsAccount(sessionStorage.getItem('mk_last_order_account') === '1');
    } catch {
      /* ignore */
    }
  }, [refresh]);

  useEffect(() => {
    if (!id) {
      setFailed(true);
      return;
    }
    // the status is changed in Polpo Admin: always read it fresh from the API, also when the tab regains focus
    const load = () =>
      api<OrderDto>(`/orders/confirmation/${encodeURIComponent(id)}`, { locale })
        .then(setOrder)
        .catch(() => setFailed(true));
    void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [id, locale]);

  if (failed) {
    return (
      <div style={{ paddingBlock: 64 }}>
        <h1 className="h2">{t('notFound')}</h1>
        <Link className="btn btn-p" href="/shop" style={{ marginTop: 24 }}>
          {t('continue')}
        </Link>
      </div>
    );
  }
  if (!order) return <p className="body" role="status" style={{ paddingBlock: 64 }}>{t('loading')}</p>;

  const name = order.shippingAddress.firstName;
  const time = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(order.createdAt));
  const cancelled = order.status === 'CANCELLED';
  const doneCount = STEPS_DONE[order.status] ?? 1;
  const steps = [
    { label: t('timeline.sent'), when: t('timeline.sentWhen', { time }) },
    { label: t('timeline.confirmed'), when: t('timeline.confirmedWhen') },
    { label: t('timeline.paid'), when: t('timeline.paidWhen') },
    { label: t('timeline.shipped'), when: order.trackingNo ?? t('timeline.shippedWhen') },
  ].map((st, i) => ({ ...st, done: i < doneCount, current: !cancelled && i === doneCount - 1 }));

  return (
    <div style={{ paddingBlock: '48px 88px', display: 'flex', flexDirection: 'column', gap: 32, maxWidth: 960, marginInline: 'auto' }}>
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <span className="tr">
          <span className="ic" style={{ width: 64, height: 64, background: 'var(--color-success-100)', color: 'var(--color-success-700)' }}>
            <CheckCircle2 size={30} strokeWidth={1.5} aria-hidden />
          </span>
        </span>
        <p className="eyebrow" style={{ marginTop: 12 }}>
          {t('eyebrow', { number: order.number })}
        </p>
        <h1 className="h1" style={{ maxWidth: 760 }}>
          {name ? t('title', { name }) : t('titleNoName')}
        </h1>
        <p className="body muted" style={{ maxWidth: 620 }}>
          {t('text', { email: order.email })}
        </p>
      </div>

      <div className="panel" style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 32 }}>
        {cancelled && (
          <p className="alert" role="status">
            {t('timeline.cancelled')}
          </p>
        )}
        <ol className={s.timeline} aria-label={t('timeline.label')}>
          {steps.map((st, i) => (
            <li key={st.label} aria-current={st.current ? 'step' : undefined}>
              <span className={clsx(s.dot, st.done && s.dotDone)} aria-hidden>
                {st.done ? <Check size={16} strokeWidth={2} /> : i + 1}
              </span>
              <b className="sm" style={{ color: 'var(--color-ink-900)' }}>
                {st.label}
              </b>
              <span className="cap">{st.when}</span>
            </li>
          ))}
        </ol>
        <div className="g2" style={{ gap: 40 }}>
          <div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {order.items.map((it, i) => (
                <li key={i} className={s.mini}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b className="serif" style={{ fontSize: 17, display: 'block' }}>
                      {it.quantity} × {it.name}
                    </b>
                    {it.variantLabel && <span className="cap">{it.variantLabel}</span>}
                  </span>
                  <b>{price(it.unitPriceCents * it.quantity)}</b>
                </li>
              ))}
            </ul>
            <div className="sr">
              <span>{tc('shipping', { method: tc(`methods.${order.deliveryMethod}`) })}</span>
              <span>{order.shippingCents === 0 ? tc('free') : price(order.shippingCents)}</span>
            </div>
            {order.giftWrapCents > 0 && (
              <div className="sr">
                <span>{tc('giftWrapLine')}</span>
                <span>{price(order.giftWrapCents)}</span>
              </div>
            )}
            <div className="st-tot">
              <span>{tc('total')}</span>
              <span>{price(order.totalCents)}</span>
            </div>
            <p className="cap" style={{ marginTop: 6 }}>
              {tc('vat', { rate: Math.round(vatRate * 100), amount: price(order.vatIncludedCents) })}
            </p>
          </div>
          <div className="sm" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <b style={{ color: 'var(--color-ink-900)' }}>{t('deliveryAddress')}</b>
            <p className="sm">{formatAddressLines(order.shippingAddress).join(', ')}</p>
            <p className="cap">{formatDate(order.createdAt, locale)}</p>
            <b style={{ color: 'var(--color-ink-900)', marginTop: 12 }}>{t('questions')}</b>
            <p className="sm">{t('questionsText', { email: contactEmail, number: order.number })}</p>
          </div>
        </div>
      </div>

      {!customer && <CreateAccount email={order.email} highlight={wantsAccount} register={register} locale={locale} te={te} />}

      <div style={{ textAlign: 'center' }}>
        <Link className="btn btn-p" href="/shop">
          {t('continue')}
        </Link>
      </div>
    </div>
  );
}

function CreateAccount({
  email,
  highlight,
  register,
  locale,
  te,
}: {
  email: string;
  highlight: boolean;
  register: ReturnType<typeof useAuth>['register'];
  locale: Locale;
  te: (k: string, v?: Record<string, number>) => string;
}) {
  const t = useTranslations('checkout.thanks');
  const [open, setOpen] = useState(highlight);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => setOpen(highlight), [highlight]);

  if (done) {
    return (
      <p className="alert alert-ok" role="status">
        <CheckCircle2 size={20} strokeWidth={1.5} aria-hidden /> {t('accountCreated', { email })}
      </p>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password') ?? '');
    if (password.length < PASSWORD_MIN) {
      setError(te('minLength', { min: PASSWORD_MIN }));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await register({ email, password, locale });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : te('generic'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel" style={{ padding: '24px 28px', display: 'flex', gap: 20, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <span className="sm" style={{ flex: '1 1 320px' }}>
        <b style={{ color: 'var(--color-ink-900)' }}>{t('accountTitle')}</b>
        <br />
        {t('accountText', { email })}
      </span>
      {open ? (
        <form onSubmit={onSubmit} noValidate style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="fld">
            <label className="lbl" htmlFor="ty-pw">
              {t('password')}
            </label>
            <input
              id="ty-pw"
              name="password"
              type="password"
              className="inp"
              autoComplete="new-password"
              minLength={PASSWORD_MIN}
              style={{ height: 42, width: 240 }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'ty-pw-err' : 'ty-pw-hint'}
            />
            <span className="cap" id="ty-pw-hint">
              {t('passwordHint')}
            </span>
            {error && (
              <p className="err" id="ty-pw-err">
                {error}
              </p>
            )}
          </div>
          <button className="btn btn-p btn-sm" disabled={busy} style={{ marginBottom: 22 }}>
            {t('createAccount')}
          </button>
        </form>
      ) : (
        <button type="button" className="btn btn-s btn-sm" onClick={() => setOpen(true)}>
          {t('createAccount')}
        </button>
      )}
    </div>
  );
}
