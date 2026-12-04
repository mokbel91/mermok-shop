'use client';

import { ChevronDown, Globe } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import clsx from 'clsx';
import { LOCALES, LOCALE_LABEL, type Locale } from '@mermok/shared';
import { usePathname, useRouter } from '@/i18n/navigation';
import { storeLocale } from '@/lib/locale-preference';
import { useUi } from '@/components/providers/UiProvider';

/** Switches language and keeps the user on the same page (FR-05). */
export function useSwitchLocale() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const { alternates } = useUi();
  const [pending, start] = useTransition();
  const switchTo = (next: Locale) => {
    const nextParams = { ...(params as Record<string, string>), ...(alternates?.[next] ?? {}) };
    delete (nextParams as Record<string, unknown>).locale;
    start(() => {
      // @ts-expect-error -- pathname and params come from the current route
      router.replace({ pathname, params: nextParams, query: Object.fromEntries(new URLSearchParams(window.location.search)) }, { locale: next });
    });
  };
  return { switchTo, pending };
}

export function LanguageSwitcher() {
  const locale = useLocale() as Locale;
  const t = useTranslations('common.header');
  const { switchTo } = useSwitchLocale();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative' }} className="hide-m">
      <button
        type="button"
        className="lang"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${locale.toUpperCase()} – ${t('languageCurrent', { language: LOCALE_LABEL[locale] })}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Globe size={16} strokeWidth={1.5} aria-hidden /> {locale.toUpperCase()}
        <ChevronDown size={14} strokeWidth={1.5} aria-hidden />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={t('language')}
          className="panel"
          style={{ position: 'absolute', insetInlineEnd: 0, top: 44, listStyle: 'none', margin: 0, padding: 6, minWidth: 160, borderRadius: 14, zIndex: 50 }}
        >
          {LOCALES.map((l) => (
            <li key={l}>
              <button
                type="button"
                role="option"
                aria-selected={l === locale}
                lang={l}
                className={clsx('chip', l === locale && 'chip-on')}
                style={{ width: '100%', justifyContent: 'space-between', border: 0, marginBlock: 2 }}
                onClick={() => {
                  setOpen(false);
                  storeLocale(l);
                  if (l !== locale) switchTo(l);
                }}
              >
                {LOCALE_LABEL[l]} <span className="cap">{l.toUpperCase()}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
