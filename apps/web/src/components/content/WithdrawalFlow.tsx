'use client';

import { CheckCircle2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { formatDate, withdrawalSchema, type Locale, type WithdrawalInput } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/client-api';
import styles from './content.module.css';

type Field = 'orderNumber' | 'email' | 'name';
const REASONS = ['none', 'changedMind', 'notAsExpected', 'damaged', 'late', 'other'] as const;

interface Receipt {
  id: string;
  receivedAt: string;
  orderMatched: boolean;
}

/**
 * "Vertrag widerrufen" (§356a BGB): form → summary with a second button
 * "Widerruf bestätigen" → receipt with timestamp. Both labels are fixed by law.
 */
export function WithdrawalFlow({ defaultOrder = '', defaultEmail = '' }: { defaultOrder?: string; defaultEmail?: string }) {
  const t = useTranslations('content.withdrawal');
  const te = useTranslations('common.errors');
  const locale = useLocale() as Locale;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [data, setData] = useState<WithdrawalInput | null>(null);
  const [reasonKey, setReasonKey] = useState<(typeof REASONS)[number]>('none');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const focusHeading = () => setTimeout(() => headingRef.current?.focus(), 0);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const reason = String(fd.get('reason') ?? 'none') as (typeof REASONS)[number];
    const input = {
      orderNumber: String(fd.get('orderNumber') ?? '').trim().toUpperCase(),
      email: String(fd.get('email') ?? ''),
      name: String(fd.get('name') ?? ''),
      items: String(fd.get('items') ?? ''),
      reason: reason === 'none' ? '' : t(`reasons.${reason}`),
      locale,
      website: String(fd.get('website') ?? ''),
    };
    const parsed = withdrawalSchema.safeParse(input);
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of parsed.error.issues) {
        const f = issue.path[0] as Field;
        next[f] = f === 'email' ? te('email') : te('required');
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setReasonKey(reason);
    setData(parsed.data);
    setStep(2);
    focusHeading();
  }

  async function confirm() {
    if (!data) return;
    setBusy(true);
    setServerError(null);
    try {
      const res = await api<Receipt>('/withdrawals', { body: data, locale });
      setReceipt(res);
      setStep(3);
      focusHeading();
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : te('generic'));
    } finally {
      setBusy(false);
    }
  }

  const stepper = (
    <ol className="steps" style={{ listStyle: 'none', padding: 0, margin: '28px 0 0', flexWrap: 'wrap' }}>
      {[t('stepOrder'), t('stepItems'), t('stepConfirm')].map((label, i) => {
        const n = i + 1;
        // Step 1 (form) covers "your order" + "choose items"; step 2 is the confirmation.
        const current = step === 1 ? 1 : step === 2 ? 3 : 4;
        const state = n < current ? 'st-d' : n === current ? 'st-c' : '';
        return (
          <li key={label} style={{ display: 'contents' }}>
            {i > 0 && <i className="st-l" aria-hidden />}
            <span className={clsx('st', state)} aria-current={state === 'st-c' ? 'step' : undefined}>
              <b>{n}</b>
              <span>{label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );

  const fieldProps = (name: Field) => ({
    id: `wd-${name}`,
    name,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `wd-${name}-err` : undefined,
    required: true,
  });
  const err = (name: Field) =>
    errors[name] ? (
      <p className="err" id={`wd-${name}-err`}>
        {errors[name]}
      </p>
    ) : null;

  if (step === 3 && receipt && data) {
    const when = formatDate(receipt.receivedAt, locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Berlin' });
    return (
      <>
        {stepper}
        <div className={clsx('panel', styles.withdrawPanel)} role="status">
          <div className={styles.full} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <CheckCircle2 size={32} strokeWidth={1.5} aria-hidden style={{ color: 'var(--color-success-700)', flex: 'none' }} />
            <div>
              <h2 className="h3" ref={headingRef} tabIndex={-1}>
                {t('doneTitle')}
              </h2>
              <p className="body" style={{ marginTop: 8 }}>
                {t('doneText', { date: when, email: data.email })}
              </p>
              <p className="body" style={{ marginTop: 8 }}>
                {receipt.orderMatched ? t('doneNext') : t('doneUnmatched')}
              </p>
            </div>
          </div>
          <dl className={clsx(styles.summary, styles.full)}>
            <dt>{t('reference')}</dt>
            <dd dir="ltr">{receipt.id}</dd>
            <dt>{t('orderNumber')}</dt>
            <dd dir="ltr">{data.orderNumber}</dd>
          </dl>
          <div className={styles.full}>
            <Link className="btn btn-s" href="/">
              {t('home')}
            </Link>
          </div>
        </div>
      </>
    );
  }

  if (step === 2 && data) {
    return (
      <>
        {stepper}
        <div className={clsx('panel', styles.withdrawPanel)}>
          <div className={styles.full}>
            <h2 className="h3" ref={headingRef} tabIndex={-1}>
              {t('summaryTitle')}
            </h2>
            <p className="body" style={{ marginTop: 8 }}>
              {t('summaryText')}
            </p>
          </div>
          <dl className={clsx(styles.summary, styles.full)}>
            <dt>{t('orderNumber')}</dt>
            <dd dir="ltr">{data.orderNumber}</dd>
            <dt>{t('email')}</dt>
            <dd>{data.email}</dd>
            <dt>{t('name')}</dt>
            <dd>{data.name}</dd>
            <dt>{t('items')}</dt>
            <dd>{data.items || t('itemsAll')}</dd>
            <dt>{t('reason')}</dt>
            <dd>{t(`reasons.${reasonKey}`)}</dd>
          </dl>
          {serverError && (
            <p className={clsx('alert alert-err', styles.full)} role="alert">
              {serverError}
            </p>
          )}
          <div className={styles.full} style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-p" onClick={confirm} disabled={busy}>
              {busy ? t('sending') : t('confirm')}
            </button>
            <button
              type="button"
              className="btn btn-s"
              disabled={busy}
              onClick={() => {
                setStep(1);
                setServerError(null);
              }}
            >
              {t('back')}
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {stepper}
      <form ref={formRef} noValidate onSubmit={onSubmit} className={clsx('panel', styles.withdrawPanel)}>
        <div className="fld">
          <label className="lbl" htmlFor="wd-orderNumber">
            {t('orderNumber')} <span aria-hidden>*</span>
          </label>
          <input className="inp" dir="ltr" placeholder={t('orderNumberPlaceholder')} defaultValue={data?.orderNumber ?? defaultOrder} autoComplete="off" {...fieldProps('orderNumber')} />
          {err('orderNumber')}
        </div>
        <div className="fld">
          <label className="lbl" htmlFor="wd-email">
            {t('email')} <span aria-hidden>*</span>
          </label>
          <input className="inp" type="email" autoComplete="email" defaultValue={data?.email ?? defaultEmail} {...fieldProps('email')} />
          {err('email')}
        </div>
        <div className={clsx('fld', styles.full)}>
          <label className="lbl" htmlFor="wd-name">
            {t('name')} <span aria-hidden>*</span>
          </label>
          <input className="inp" autoComplete="name" defaultValue={data?.name ?? ''} {...fieldProps('name')} />
          {err('name')}
        </div>
        <div className={clsx('fld', styles.full)}>
          <label className="lbl" htmlFor="wd-items">
            {t('items')}
          </label>
          <textarea className="inp" id="wd-items" name="items" style={{ height: 96 }} placeholder={t('itemsPlaceholder')} defaultValue={data?.items ?? ''} aria-describedby="wd-items-hint" />
          <p className="cap" id="wd-items-hint">
            {t('itemsHint')}
          </p>
        </div>
        <div className={clsx('fld', styles.full)}>
          <label className="lbl" htmlFor="wd-reason">
            {t('reason')}
          </label>
          <select className="inp" id="wd-reason" name="reason" defaultValue={reasonKey}>
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {t(`reasons.${r}`)}
              </option>
            ))}
          </select>
        </div>
        <div aria-hidden style={{ position: 'absolute', insetInlineStart: -10000 }}>
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <div className={styles.full} style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="submit" className="btn btn-p">
            {t('submit')}
          </button>
          <span className="cap">{t('noLogin')}</span>
        </div>
      </form>
    </>
  );
}
