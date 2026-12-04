'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Link } from '@/i18n/navigation';
import styles from '@/components/content/content.module.css';

/** Friendly error boundary for all localized pages. */
export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('content.error');
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className={`wrap ${styles.centered}`} role="alert">
      <h1 className="h1">{t('title')}</h1>
      <p className="body muted" style={{ maxWidth: 520 }}>
        {t('text')}
      </p>
      {error.digest && <p className="cap" dir="ltr">Ref: {error.digest}</p>}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button type="button" className="btn btn-p" onClick={reset}>
          {t('retry')}
        </button>
        <Link className="btn btn-s" href="/">
          {t('home')}
        </Link>
      </div>
    </section>
  );
}
