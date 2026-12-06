'use client';

import { useTranslations } from 'next-intl';
import type { Address } from '@mermok/shared';
import s from './checkout.module.css';

export type AddressErrors = Partial<Record<keyof Address, string>>;

type Field = {
  key: keyof Address;
  span: string;
  required?: boolean;
  autoComplete: string;
  inputMode?: 'numeric' | 'tel';
  placeholder?: string;
};

/** German address fields (FR-28): 5-digit PLZ, country fixed to Germany. */
export function AddressFields({
  prefix,
  value,
  onChange,
  errors,
  section = 'shipping',
  companyRequired = false,
}: {
  prefix: string;
  value: Partial<Address>;
  onChange: (patch: Partial<Address>) => void;
  errors: AddressErrors;
  section?: 'shipping' | 'billing';
  companyRequired?: boolean;
}) {
  const t = useTranslations('checkout.address');
  const fields: Field[] = [
    { key: 'firstName', span: s.span3, required: true, autoComplete: 'given-name' },
    { key: 'lastName', span: s.span3, required: true, autoComplete: 'family-name' },
    { key: 'company', span: s.span6, required: companyRequired, autoComplete: 'organization' },
    { key: 'street', span: s.span4, required: true, autoComplete: 'address-line1' },
    { key: 'houseNumber', span: s.span2, required: true, autoComplete: 'off' },
    { key: 'addressLine2', span: s.span6, autoComplete: 'address-line2', placeholder: t('addressLine2Placeholder') },
    { key: 'postalCode', span: s.span2, required: true, autoComplete: 'postal-code', inputMode: 'numeric' },
    { key: 'city', span: s.span4, required: true, autoComplete: 'address-level2' },
  ];
  const ac = (v: string) => (v === 'off' ? v : `${section} ${v}`);

  return (
    <>
      {fields.map((f) => {
        const id = `${prefix}-${f.key}`;
        const err = errors[f.key];
        return (
          <div key={f.key} className={`fld ${f.span}`}>
            <label className="lbl" htmlFor={id}>
              {t(f.key)}
              {f.required ? ' *' : ` ${t('optional')}`}
            </label>
            <input
              id={id}
              className="inp"
              value={(value[f.key] as string | undefined) ?? ''}
              onChange={(e) => onChange({ [f.key]: e.target.value })}
              autoComplete={ac(f.autoComplete)}
              inputMode={f.inputMode}
              maxLength={f.key === 'postalCode' ? 5 : undefined}
              placeholder={f.placeholder}
              required={f.required}
              aria-required={f.required}
              aria-invalid={err ? true : undefined}
              aria-describedby={err ? `${id}-err` : undefined}
            />
            {err && (
              <p className="err" id={`${id}-err`}>
                {err}
              </p>
            )}
          </div>
        );
      })}
      <div className={`fld ${s.span3}`}>
        <label className="lbl" htmlFor={`${prefix}-country`}>
          {t('country')}
        </label>
        <select id={`${prefix}-country`} className="inp" disabled value="DE" aria-describedby={`${prefix}-country-hint`}>
          <option value="DE">{t('germany')}</option>
        </select>
        <span className="cap" id={`${prefix}-country-hint`}>
          {t('countryHint')}
        </span>
      </div>
      <div className={`fld ${s.span3}`}>
        <label className="lbl" htmlFor={`${prefix}-phone`}>
          {t('phone')} {t('optional')}
        </label>
        <input
          id={`${prefix}-phone`}
          className="inp"
          type="tel"
          inputMode="tel"
          autoComplete={ac('tel')}
          value={value.phone ?? ''}
          placeholder={t('phonePlaceholder')}
          onChange={(e) => onChange({ phone: e.target.value })}
        />
      </div>
    </>
  );
}
