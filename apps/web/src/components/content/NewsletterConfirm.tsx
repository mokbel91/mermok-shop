'use client';

import { CheckCircle2, CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/client-api';

/** Double opt-in confirmation (FR-43): confirms the token once on load. */
export function NewsletterConfirm({ token }: { token?: string }) {
  const t = useTranslations('content.newsletter');
  const [state, setState] = useState<'pending' | 'ok' | 'fail' | 'missing'>(token ? 'pending' : 'missing');
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    api('/newsletter/confirm', { body: { token } })
      .then(() => setState('ok'))
      .catch(() => setState('fail'));
  }, [token]);

  if (state === 'pending') {
    return (
      <p className="body" role="status">
        {t('confirming')}
      </p>
    );
  }

  const ok = state === 'ok';
  const key = ok ? 'success' : state === 'fail' ? 'failure' : 'missing';
  return (
    <div role="status" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      {ok ? (
        <CheckCircle2 size={48} strokeWidth={1.5} aria-hidden style={{ color: 'var(--color-success-700)' }} />
      ) : (
        <CircleAlert size={48} strokeWidth={1.5} aria-hidden style={{ color: 'var(--color-copper-500)' }} />
      )}
      <h1 className="h2">{t(`${key}Title`)}</h1>
      <p className="body muted" style={{ maxWidth: 480 }}>
        {t(`${key}Text`)}
      </p>
      <Link className="btn btn-s" href="/">
        {t('home')}
      </Link>
    </div>
  );
}
