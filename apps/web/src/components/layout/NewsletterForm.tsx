'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { newsletterSchema } from '@mermok/shared';
import { api } from '@/lib/client-api';

/** Footer newsletter signup with double opt-in (FR-43). */
export function NewsletterForm() {
  const t = useTranslations('common.footer');
  const te = useTranslations('common.errors');
  const locale = useLocale();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  if (state === 'done') {
    return (
      <p className="sm" role="status" style={{ color: 'var(--color-success-700)' }}>
        {t('subscribed')}
      </p>
    );
  }

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const parsed = newsletterSchema.safeParse({ email: fd.get('email'), locale });
        if (!parsed.success) {
          setError(te('email'));
          return;
        }
        setError(null);
        setState('busy');
        try {
          await api('/newsletter', { body: { ...parsed.data, website: String(fd.get('website') ?? '') } });
          setState('done');
        } catch {
          setError(te('generic'));
          setState('idle');
        }
      }}
    >
      <div style={{ display: 'flex', gap: 8 }}>
        <label style={{ flex: 1 }}>
          <span className="sr-only">{t('emailLabel')}</span>
          <input
            className="inp"
            type="email"
            name="email"
            autoComplete="email"
            placeholder={t('emailLabel')}
            style={{ height: 46 }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'nl-err' : undefined}
          />
        </label>
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: 'absolute', insetInlineStart: -10000 }} />
        <button className="btn btn-p btn-sm" style={{ height: 46 }} disabled={state === 'busy'}>
          {t('subscribe')}
        </button>
      </div>
      {error && (
        <p className="err" id="nl-err" style={{ marginTop: 6 }}>
          {error}
        </p>
      )}
    </form>
  );
}
