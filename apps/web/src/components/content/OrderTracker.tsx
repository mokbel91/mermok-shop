'use client';

import clsx from 'clsx';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { formatDate, type Locale } from '@mermok/shared';
import { ApiError, api } from '@/lib/client-api';
import styles from './content.module.css';

interface Tracked {
  number: string;
  status: string;
  createdAt: string;
  trackingNo: string | null;
  events: Array<{ status: string; at: string }>;
}

/** Order number → current status (same wording as the status emails). Shows no personal data. */
export function OrderTracker() {
  const t = useTranslations('account.track');
  const labels = useTranslations('account.orders.statusLabel');
  const locale = useLocale() as Locale;
  const [number, setNumber] = useState('');
  const [data, setData] = useState<Tracked | null>(null);
  const [error, setError] = useState<'notFound' | 'error' | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const n = number.trim();
    if (!n) return;
    setBusy(true);
    setError(null);
    setData(null);
    try {
      setData(await api<Tracked>(`/orders/track/${encodeURIComponent(n)}`));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'notFound' : 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <form onSubmit={onSubmit} className={clsx('panel', styles.withdrawPanel)} noValidate>
        <div className={clsx('fld', styles.full)}>
          <label className="lbl" htmlFor="track-number">
            {t('label')}
          </label>
          <input
            id="track-number"
            className="inp"
            dir="ltr"
            autoComplete="off"
            placeholder={t('placeholder')}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
          />
        </div>
        <div className={styles.full}>
          <button type="submit" className="btn btn-p" disabled={busy || !number.trim()}>
            {t('submit')}
          </button>
        </div>
      </form>

      {error && (
        <p className="alert alert-err" role="alert" style={{ marginTop: 16 }}>
          {t(error)}
        </p>
      )}

      {data && (
        <div className="panel" role="status" style={{ marginTop: 24 }}>
          <p className="eyebrow">{data.number}</p>
          <h2 className="h3" style={{ marginTop: 4 }}>
            {labels(data.status as 'NEW')}
          </h2>
          <p className="body" style={{ marginTop: 8 }}>
            {t(`text.${data.status}` as 'text.NEW')}
          </p>
          <p className="sm muted" style={{ marginTop: 12 }}>
            {t('placed')}: {formatDate(data.createdAt, locale)}
          </p>
          {data.trackingNo && (
            <p className="body" style={{ marginTop: 12 }}>
              {t('trackingNo')}:{' '}
              <a
                dir="ltr"
                href={`https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=${encodeURIComponent(data.trackingNo)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {data.trackingNo}
              </a>
            </p>
          )}
          <h3 className="h4" style={{ marginTop: 20 }}>
            {t('history')}
          </h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>
            {data.events.map((ev, i) => (
              <li key={`${ev.status}-${i}`} className="sm" style={{ padding: '4px 0' }}>
                {formatDate(ev.at, locale)} · {labels(ev.status as 'NEW')}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
