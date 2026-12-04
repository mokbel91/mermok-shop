'use client';

import { Cookie } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { LEGAL_SLUGS } from '@/i18n/routing';
import { useUi } from '@/components/providers/UiProvider';
import { useFocusTrap } from './useFocusTrap';

const KEY = 'mk_consent_v1';

export interface Consent {
  necessary: true;
  statistics: boolean;
  decidedAt: string;
}

export function readConsent(): Consent | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}

/** Consent banner (FR-04, TDDDG): nothing non-essential runs before a choice. */
export function CookieConsent() {
  const t = useTranslations('common.cookie');
  const locale = useLocale() as 'de';
  const { overlay, open, close } = useUi();
  const [needsChoice, setNeedsChoice] = useState(false);
  const [settings, setSettings] = useState(false);
  const [stats, setStats] = useState(false);
  const visible = needsChoice || overlay === 'cookies';
  const ref = useFocusTrap<HTMLDivElement>(visible, () => {
    if (!needsChoice) close();
  });

  useEffect(() => {
    const c = readConsent();
    if (!c) setNeedsChoice(true);
    else setStats(c.statistics);
  }, []);

  useEffect(() => {
    if (overlay === 'cookies') setSettings(true);
  }, [overlay]);

  if (!visible) return null;

  const save = (statistics: boolean) => {
    const c: Consent = { necessary: true, statistics, decidedAt: new Date().toISOString() };
    try {
      localStorage.setItem(KEY, JSON.stringify(c));
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent('mk:consent', { detail: c }));
    setNeedsChoice(false);
    setSettings(false);
    if (overlay === 'cookies') close();
  };

  return (
    <>
      <div className="scrim" aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-title"
        className="cookie-box"
        style={{ position: 'fixed', insetInline: 16, bottom: 32, marginInline: 'auto', maxWidth: 880, zIndex: 62, background: 'var(--color-surface)', borderRadius: 24, padding: '32px 36px', boxShadow: '0 16px 40px rgba(42,33,28,.18)', display: 'flex', gap: 32, alignItems: 'center' }}
      >
        <span style={{ color: 'var(--color-copper-500)', flex: 'none' }} className="hide-m">
          <Cookie size={40} strokeWidth={1.5} aria-hidden />
        </span>
        <div style={{ flex: 1 }}>
          <h2 className="h3" id="cookie-title">
            {t('title')}
          </h2>
          <p className="sm" style={{ marginTop: 8 }}>
            {t('text')}{' '}
            <Link href={{ pathname: '/[page]', params: { page: LEGAL_SLUGS.datenschutz[locale] } }}>{t('privacy')}</Link> ·{' '}
            <Link href={{ pathname: '/[page]', params: { page: LEGAL_SLUGS.impressum[locale] } }}>{t('imprint')}</Link>
          </p>
          {settings && (
            <fieldset style={{ border: 0, padding: 0, margin: '16px 0 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label className="chk">
                <input type="checkbox" checked disabled />
                <span>
                  <b>{t('necessary')}</b> – {t('necessaryText')}
                </span>
              </label>
              <label className="chk">
                <input type="checkbox" checked={stats} onChange={(e) => setStats(e.target.checked)} />
                <span>
                  <b>{t('statistics')}</b> – {t('statisticsText')}
                </span>
              </label>
            </fieldset>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 'none', width: 220 }} className="cookie-actions">
          {/* Equal prominence for accept and reject (TDDDG / EDPB guidance). */}
          <button className="btn btn-p btn-sm" type="button" onClick={() => save(true)}>
            {t('acceptAll')}
          </button>
          <button className="btn btn-p btn-sm" type="button" onClick={() => save(false)}>
            {t('necessaryOnly')}
          </button>
          {settings ? (
            <button className="btn btn-s btn-sm" type="button" onClick={() => save(stats)}>
              {t('save')}
            </button>
          ) : (
            <button className="lnk" type="button" style={{ fontSize: 14 }} onClick={() => setSettings(true)}>
              {t('settings')}
            </button>
          )}
        </div>
      </div>
    </>
  );
}

/** Footer link "Cookie settings" re-opens the dialog. */
export function CookieSettingsButton({ label }: { label: string }) {
  const { open } = useUi();
  return (
    <button type="button" onClick={() => open('cookies')}>
      {label}
    </button>
  );
}
