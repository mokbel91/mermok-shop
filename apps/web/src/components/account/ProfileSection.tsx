'use client';

import { Download, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { LOCALES, LOCALE_LABEL, type CustomerDto } from '@mermok/shared';
import { useRouter } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/client-api';
import { useAuth } from '@/components/providers/AuthProvider';
import s from './account.module.css';

/** Profile, password reset, GDPR data export and account deletion (FR-35). */
export function ProfileSection({ customer }: { customer: CustomerDto }) {
  const t = useTranslations('account.profile');
  const te = useTranslations('common.errors');
  const locale = useLocale();
  const router = useRouter();
  const { refresh } = useAuth();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await api('/me', {
        method: 'PATCH',
        body: {
          firstName: String(fd.get('pf-first') ?? '').trim(),
          lastName: String(fd.get('pf-last') ?? '').trim(),
          phone: String(fd.get('pf-phone') ?? '').trim(),
          locale: String(fd.get('pf-locale') ?? locale),
          marketingConsent: fd.get('pf-marketing') === 'on',
        },
      });
      await refresh();
      setMsg({ ok: true, text: t('saved') });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError ? err.message : te('generic') });
    }
  }

  async function exportData() {
    const data = await api<unknown>('/me/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mermok-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await api('/me', { method: 'DELETE' });
      await refresh();
      router.replace('/');
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError ? err.message : te('generic') });
      setDeleting(false);
    }
  }

  return (
    <>
      <section className="sum" aria-labelledby="pf-title">
        <h2 className="h3" id="pf-title" style={{ marginBottom: 16 }}>
          {t('title')}
        </h2>
        {msg && (
          <p className={`alert ${msg.ok ? 'alert-ok' : 'alert-err'}`} role={msg.ok ? 'status' : 'alert'} style={{ marginBottom: 16 }}>
            {msg.text}
          </p>
        )}
        <form onSubmit={save} className={s.addrGrid}>
          <div className="fld">
            <label className="lbl" htmlFor="pf-first">
              {t('firstName')}
            </label>
            <input id="pf-first" name="pf-first" className="inp" autoComplete="given-name" defaultValue={customer.firstName ?? ''} />
          </div>
          <div className="fld">
            <label className="lbl" htmlFor="pf-last">
              {t('lastName')}
            </label>
            <input id="pf-last" name="pf-last" className="inp" autoComplete="family-name" defaultValue={customer.lastName ?? ''} />
          </div>
          <div className="fld">
            <label className="lbl" htmlFor="pf-email">
              {t('email')}
            </label>
            <input id="pf-email" className="inp" value={customer.email} readOnly aria-readonly />
          </div>
          <div className="fld">
            <label className="lbl" htmlFor="pf-phone">
              {t('phone')}
            </label>
            <input id="pf-phone" name="pf-phone" type="tel" className="inp" autoComplete="tel" defaultValue={customer.phone ?? ''} />
          </div>
          <div className="fld">
            <label className="lbl" htmlFor="pf-locale">
              {t('language')}
            </label>
            <select id="pf-locale" name="pf-locale" className="inp" defaultValue={customer.locale}>
              {LOCALES.map((l) => (
                <option key={l} value={l} lang={l}>
                  {LOCALE_LABEL[l]}
                </option>
              ))}
            </select>
            <span className="cap">{t('languageHint')}</span>
          </div>
          <label className="chk" style={{ alignSelf: 'center' }}>
            <input type="checkbox" name="pf-marketing" defaultChecked={customer.marketingConsent} />
            {t('marketing')}
          </label>
          <div>
            <button className="btn btn-p btn-sm" type="submit">
              {t('save')}
            </button>
          </div>
        </form>
      </section>

      <section className="sum" aria-labelledby="pw-title">
        <h2 className="h4" id="pw-title">
          {t('passwordTitle')}
        </h2>
        <p className="sm" style={{ margin: '8px 0 12px' }}>
          {t('passwordText')}
        </p>
        {resetSent ? (
          <p className="alert alert-ok" role="status">
            {t('resetSent', { email: customer.email })}
          </p>
        ) : (
          <button
            type="button"
            className="btn btn-s btn-sm"
            onClick={async () => {
              await api('/auth/reset', { body: { email: customer.email, kind: 'customer' }, locale }).catch(() => undefined);
              setResetSent(true);
            }}
          >
            {t('sendReset')}
          </button>
        )}
      </section>

      <section className="sum" aria-labelledby="exp-title">
        <h2 className="h4" id="exp-title">
          {t('exportTitle')}
        </h2>
        <p className="sm" style={{ margin: '8px 0 12px' }}>
          {t('exportText')}
        </p>
        <button type="button" className="btn btn-s btn-sm" onClick={() => void exportData()}>
          <Download size={16} strokeWidth={1.5} aria-hidden /> {t('export')}
        </button>
      </section>

      <section className={`sum ${s.danger}`} aria-labelledby="del-title">
        <h2 className="h4" id="del-title">
          {t('deleteTitle')}
        </h2>
        <p className="sm" style={{ margin: '8px 0 12px' }}>
          {t('deleteText')}
        </p>
        <div className="fld" style={{ maxWidth: 320 }}>
          <label className="lbl" htmlFor="del-confirm">
            {t('deleteConfirm', { word: t('deleteWord') })}
          </label>
          <input id="del-confirm" className="inp" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
        </div>
        <button
          type="button"
          className="btn btn-s btn-sm"
          style={{ marginTop: 12, color: 'var(--color-error-700)', borderColor: 'var(--color-error-700)' }}
          disabled={deleting || confirmText.trim().toUpperCase() !== t('deleteWord').toUpperCase()}
          onClick={() => void deleteAccount()}
        >
          <Trash2 size={16} strokeWidth={1.5} aria-hidden /> {t('delete')}
        </button>
      </section>
    </>
  );
}
