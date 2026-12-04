'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Address } from '@mermok/shared';
import { api, ApiError } from '@/lib/client-api';
import { AddressFields, type AddressErrors } from '@/components/checkout/AddressFields';
import { validateAddress } from '@/components/checkout/AddressStep';
import { EMPTY_ADDRESS, formatAddressLines } from '@/components/checkout/checkoutState';
import cs from '@/components/checkout/checkout.module.css';
import s from './account.module.css';

type Saved = Address & { id: string; isDefault: boolean };

function clean(a: Partial<Address>) {
  const out: Record<string, unknown> = { country: 'DE' };
  for (const [k, v] of Object.entries(a)) {
    if (k === 'id' || k === 'customerId' || k === 'createdAt' || k === 'isDefault') continue;
    if (typeof v === 'string' && v.trim() !== '') out[k] = v.trim();
  }
  return out;
}

/** Address book (FR-35): add, edit, delete, set default. */
export function AddressesSection() {
  const t = useTranslations('account.addresses');
  const te = useTranslations('common.errors');
  const [list, setList] = useState<Saved[] | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; value: Partial<Address>; isDefault: boolean } | null>(null);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    api<Saved[]>('/me/addresses')
      .then(setList)
      .catch(() => setList([]));
  }, []);
  useEffect(load, [load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const errs = validateAddress(editing.value, te);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      const body = { ...clean(editing.value), isDefault: editing.isDefault };
      if (editing.id) await api(`/me/addresses/${editing.id}`, { method: 'PUT', body });
      else await api('/me/addresses', { body });
      setEditing(null);
      setMessage({ ok: true, text: t('saved') });
      load();
    } catch (err) {
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : te('generic') });
    }
  }

  async function remove(a: Saved) {
    if (!window.confirm(t('confirmDelete'))) return;
    await api(`/me/addresses/${a.id}`, { method: 'DELETE' }).catch(() => undefined);
    load();
  }

  async function makeDefault(a: Saved) {
    await api(`/me/addresses/${a.id}`, { method: 'PUT', body: { ...clean(a), isDefault: true } }).catch(() => undefined);
    load();
  }

  if (!list) return <p className="body" role="status">{t('loading')}</p>;

  return (
    <section className="sum" aria-labelledby="addr-title">
      <div className={s.head}>
        <h2 className="h3" id="addr-title">
          {t('title')}
        </h2>
        {!editing && (
          <button type="button" className="btn btn-s btn-sm" onClick={() => setEditing({ id: null, value: { ...EMPTY_ADDRESS }, isDefault: list.length === 0 })}>
            <Plus size={16} strokeWidth={1.5} aria-hidden /> {t('add')}
          </button>
        )}
      </div>
      {message && (
        <p className={`alert ${message.ok ? 'alert-ok' : 'alert-err'}`} role={message.ok ? 'status' : 'alert'} style={{ marginBottom: 16 }}>
          {message.text}
        </p>
      )}
      {editing ? (
        <form onSubmit={save} noValidate className={cs.formGrid}>
          <AddressFields prefix="acc" value={editing.value} errors={errors} onChange={(p) => setEditing({ ...editing, value: { ...editing.value, ...p } })} />
          <label className={`chk ${cs.span6}`}>
            <input type="checkbox" checked={editing.isDefault} onChange={(e) => setEditing({ ...editing, isDefault: e.target.checked })} />
            {t('defaultLabel')}
          </label>
          <div className={cs.span6} style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button className="btn btn-p btn-sm" type="submit">
              {t('save')}
            </button>
            <button
              className="btn btn-s btn-sm"
              type="button"
              onClick={() => {
                setEditing(null);
                setErrors({});
              }}
            >
              {t('cancel')}
            </button>
          </div>
        </form>
      ) : list.length === 0 ? (
        <p className="body">{t('empty')}</p>
      ) : (
        <ul className={s.addrGrid} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {list.map((a) => (
            <li key={a.id} className="panel" style={{ padding: 20, borderRadius: 14, boxShadow: 'none', border: '1px solid var(--color-line)' }}>
              {a.isDefault && (
                <span className="badge" style={{ marginBottom: 10 }}>
                  {t('default')}
                </span>
              )}
              <p className="sm">
                {formatAddressLines(a).map((l) => (
                  <span key={l} style={{ display: 'block' }}>
                    {l}
                  </span>
                ))}
              </p>
              <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
                <button type="button" className="lnk" style={{ fontSize: 14 }} onClick={() => setEditing({ id: a.id, value: { ...EMPTY_ADDRESS, ...clean(a) }, isDefault: a.isDefault })}>
                  {t('edit')}
                </button>
                {!a.isDefault && (
                  <button type="button" className="lnk" style={{ fontSize: 14 }} onClick={() => void makeDefault(a)}>
                    {t('makeDefault')}
                  </button>
                )}
                <button type="button" className="lnk" style={{ fontSize: 14 }} onClick={() => void remove(a)}>
                  {t('delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
