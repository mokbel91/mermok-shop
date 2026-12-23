'use client';

import Image from 'next/image';
import { Search, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import type { SearchSuggestionsDto } from '@mermok/shared';
import { Link, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/client-api';
import { useUi } from '@/components/providers/UiProvider';
import { usePrice } from '@/components/ui/Price';
import { useFocusTrap } from './useFocusTrap';

const RECENT_KEY = 'mk_recent_searches';

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]').slice(0, 5);
  } catch {
    return [];
  }
}

export function rememberSearch(q: string) {
  try {
    const next = [q, ...readRecent().filter((r) => r !== q)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

function Highlight({ text, q }: { text: string; q: string }) {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (!q || i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <b>{text.slice(i, i + q.length)}</b>
      {text.slice(i + q.length)}
    </>
  );
}

/** Search overlay with live suggestions (FR-37; State-Search artboard). */
export function SearchOverlay() {
  const t = useTranslations('common.search');
  const locale = useLocale();
  const price = usePrice();
  const router = useRouter();
  const { overlay, close } = useUi();
  const open = overlay === 'search';
  const ref = useFocusTrap<HTMLDivElement>(open, close);
  const [q, setQ] = useState('');
  const [data, setData] = useState<SearchSuggestionsDto | null>(null);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    if (open) setRecent(readRecent());
  }, [open]);

  useEffect(() => {
    if (!open || q.trim().length < 2) {
      setData(null);
      return;
    }
    const ctrl = setTimeout(() => {
      api<SearchSuggestionsDto>(`/search/suggest?q=${encodeURIComponent(q.trim())}`, { locale })
        .then(setData)
        .catch(() => setData(null));
    }, 180);
    return () => clearTimeout(ctrl);
  }, [q, open, locale]);

  if (!open) return null;

  const submit = (term: string) => {
    const v = term.trim();
    if (!v) return;
    rememberSearch(v);
    close();
    router.push({ pathname: '/search', query: { q: v } });
  };

  return (
    <>
      <div className="scrim" onClick={close} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={t('label')} style={{ position: 'fixed', top: 0, insetInline: 0, zIndex: 61, background: 'var(--color-cream-50)', boxShadow: 'var(--shadow-raised)', maxHeight: '100vh', overflowY: 'auto' }}>
        <div className="wrap" style={{ paddingBlock: '28px 40px' }}>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              submit(q);
            }}
            style={{ display: 'flex', gap: 16, alignItems: 'center' }}
          >
            <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, height: 60, background: 'var(--color-surface)', border: '2px solid var(--color-ink-900)', borderRadius: 999, padding: '0 24px' }}>
              <Search size={22} strokeWidth={1.5} aria-hidden />
              <span className="sr-only">{t('label')}</span>
              <input
                data-autofocus
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('placeholder')}
                aria-label={t('label')}
                style={{ border: 0, outline: 'none', height: 54, fontSize: 18, flex: 1, background: 'transparent', fontFamily: 'inherit', color: 'var(--color-ink-900)' }}
              />
            </label>
            <button className="ib" type="button" aria-label={t('close')} onClick={close}>
              <X size={24} strokeWidth={1.5} aria-hidden />
            </button>
          </form>
          <div className="search-grid" style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 48, marginTop: 28 }}>
            <div>
              {data && (data.products.length > 0 || data.categories.length > 0) && (
                <>
                  <p className="eyebrow">{t('suggestions')}</p>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 16 }}>
                    {data.products.slice(0, 3).map((p) => (
                      <li key={p.id}>
                        <button type="button" className="lnk" style={{ textDecoration: 'none', color: 'var(--color-ink-900)', fontWeight: 400, fontSize: 16 }} onClick={() => submit(p.name)}>
                          <Highlight text={p.name} q={q} />
                        </button>
                      </li>
                    ))}
                    {data.categories.map((c) => (
                      <li key={c.id}>
                        <Link href={{ pathname: '/shop/[category]', params: { category: c.slug } }} onClick={close} style={{ color: 'var(--color-ink-900)', textDecoration: 'none' }}>
                          <Highlight text={c.name} q={q} /> <span className="cap">· {t('category')}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {recent.length > 0 && (
                <>
                  <p className="eyebrow" style={{ marginTop: 28 }}>
                    {t('recent')}
                  </p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {recent.map((r) => (
                      <button key={r} type="button" className="chip" onClick={() => submit(r)}>
                        {r}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div>
              {data && data.products.length > 0 && (
                <>
                  <p className="eyebrow">{t('products')}</p>
                  <div className="g3" style={{ gap: 16 }}>
                    {data.products.slice(0, 6).map((p) => (
                      <Link key={p.id} href={{ pathname: '/p/[slug]', params: { slug: p.slug } }} onClick={close} style={{ display: 'flex', gap: 12, alignItems: 'center', textDecoration: 'none', color: 'var(--color-ink-900)', background: 'var(--color-surface)', borderRadius: 12, padding: 10 }}>
                        <span style={{ position: 'relative', width: 64, height: 64, borderRadius: 8, overflow: 'hidden', flex: 'none', background: 'var(--color-cream-200)' }}>
                          {p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="64px" style={{ objectFit: 'contain' }} />}
                        </span>
                        <span>
                          <b className="serif" style={{ fontSize: 17, display: 'block' }}>
                            {p.name}
                          </b>
                          <span className="sm">{price(p.priceCents)}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                  <button type="button" className="lnk" style={{ marginTop: 18 }} onClick={() => submit(q)}>
                    {t('seeAll', { count: data.total })}
                  </button>
                </>
              )}
              {data && data.products.length === 0 && data.categories.length === 0 && <p className="body">{t('noResults', { q })}</p>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
