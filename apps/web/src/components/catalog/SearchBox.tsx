'use client';

import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { rememberSearch } from '@/components/layout/SearchOverlay';

/** Search field on the results page (FR-37); remembers the term for the overlay's "Recent" list. */
export function SearchBox({ initial }: { initial: string }) {
  const t = useTranslations('shop.search');
  const router = useRouter();
  const [q, setQ] = useState(initial);

  useEffect(() => {
    setQ(initial);
    if (initial) rememberSearch(initial);
  }, [initial]);

  const go = (term: string) => router.push(term.trim() ? { pathname: '/search', query: { q: term.trim() } } : '/search');

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(q);
      }}
    >
      <label style={{ display: 'flex', alignItems: 'center', gap: 12, height: 60, background: 'var(--color-surface)', border: '2px solid var(--color-ink-900)', borderRadius: 999, paddingInline: 24 }}>
        <Search size={22} strokeWidth={1.5} aria-hidden />
        <span className="sr-only">{t('label')}</span>
        <input
          type="search"
          name="q"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            // emptied (also via the browser's own clear button): reset the results and heading
            if (!e.target.value && initial) router.replace('/search');
          }}
          placeholder={t('prompt')}
          style={{ border: 0, outline: 'none', height: 54, fontSize: 18, flex: 1, background: 'transparent', fontFamily: 'inherit', color: 'var(--color-ink-900)' }}
        />
        {q && (
          <button
            type="button"
            className="ib"
            aria-label={t('clear')}
            onClick={() => {
              setQ('');
              if (initial) router.replace('/search');
            }}
          >
            <X size={20} strokeWidth={1.5} aria-hidden />
          </button>
        )}
        <button type="submit" className="sr-only">
          {t('submit')}
        </button>
      </label>
    </form>
  );
}
