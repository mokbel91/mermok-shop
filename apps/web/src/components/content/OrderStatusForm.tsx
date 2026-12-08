'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/client-api';

interface StatusResult {
  found: boolean;
  number?: string;
  status?: string;
  trackingNo?: string | null;
}

export function OrderStatusForm() {
  const t = useTranslations('content.orderStatus');
  const locale = useLocale();
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<StatusResult | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setResult(null);
    try {
      setResult(await api<StatusResult>('/orders/status', { body: { orderNumber, email, locale }, locale }));
    } catch {
      setError(t('error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 28 }}>
      <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 16 }}>
        <div className="fld">
          <label className="lbl" htmlFor="os-number">
            {t('orderNumber')}
          </label>
          <input id="os-number" className="inp" dir="ltr" placeholder="MRK-2026-00001" autoComplete="off" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} required />
        </div>
        <div className="fld">
          <label className="lbl" htmlFor="os-email">
            {t('email')}
          </label>
          <input id="os-email" className="inp" type="email" dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <button type="submit" className="btn btn-p" disabled={busy || !orderNumber.trim() || !email.trim()}>
            {t('submit')}
          </button>
        </div>
      </form>
      <div aria-live="polite" style={{ marginTop: 24 }}>
        {error && <p className="body" role="alert">{error}</p>}
        {result && !result.found && <p className="body" role="alert">{t('notFound')}</p>}
        {result?.found && result.status && (
          <div className="panel" style={{ padding: 24 }}>
            <p className="cap">{result.number}</p>
            <p className="h3" style={{ marginTop: 6 }}>{t(`status.${result.status}`)}</p>
            {result.trackingNo && <p className="body" style={{ marginTop: 10 }}>{t('tracking', { trackingNo: result.trackingNo })}</p>}
            <p className="body muted" style={{ marginTop: 12 }}>{t('sent')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
