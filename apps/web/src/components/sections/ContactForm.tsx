'use client';

import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { INQUIRY_TOPICS, inquirySchema, type InquiryTopic } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { LEGAL_SLUGS } from '@/i18n/routing';
import { api, ApiError } from '@/lib/client-api';

type Fields = 'name' | 'email' | 'message';

/**
 * Contact / custom request form (FR-11 home block, FR-40 contact page).
 * Honeypot field `website` stays empty for humans.
 */
export function ContactForm({
  products = [],
  showTopic = false,
  defaultTopic = 'GENERAL',
  defaultProductId,
  compact = false,
}: {
  products?: Array<{ id: string; name: string }>;
  showTopic?: boolean;
  defaultTopic?: InquiryTopic;
  defaultProductId?: string;
  compact?: boolean;
}) {
  const t = useTranslations('common.contactForm');
  const te = useTranslations('common.errors');
  const locale = useLocale();
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [serverError, setServerError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const input = {
      topic: (fd.get('topic') as InquiryTopic) || defaultTopic,
      name: String(fd.get('name') ?? ''),
      email: String(fd.get('email') ?? ''),
      productId: (fd.get('productId') as string) || null,
      orderNumber: String(fd.get('orderNumber') ?? ''),
      message: String(fd.get('message') ?? ''),
      locale,
      website: String(fd.get('website') ?? ''),
    };
    const parsed = inquirySchema.safeParse(input);
    if (!parsed.success) {
      const next: Partial<Record<Fields, string>> = {};
      for (const issue of parsed.error.issues) {
        const f = issue.path[0] as Fields;
        if (f === 'email') next.email = te('email');
        else if (f === 'message') next.message = te('minLength', { min: 5 });
        else if (f === 'name') next.name = te('required');
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setStatus('sending');
    try {
      await api('/inquiries', { body: parsed.data, locale });
      setStatus('sent');
      form.reset();
    } catch (err) {
      setStatus('error');
      setServerError(err instanceof ApiError ? err.message : te('generic'));
    }
  }

  if (status === 'sent') {
    return (
      <p className="alert alert-ok" role="status">
        <CheckCircle2 size={20} strokeWidth={1.5} aria-hidden /> {t('sent')}
      </p>
    );
  }

  const field = (name: Fields) => ({
    name,
    id: `cf-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `cf-${name}-err` : undefined,
  });
  const err = (name: Fields) =>
    errors[name] ? (
      <p className="err" id={`cf-${name}-err`}>
        {errors[name]}
      </p>
    ) : null;

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: 14, alignContent: 'start' }}
      className="cf-grid"
    >
      <div className="fld">
        <label className="lbl" htmlFor="cf-name">
          {t('name')}
        </label>
        <input className="inp" autoComplete="name" placeholder={t('namePlaceholder')} required {...field('name')} />
        {err('name')}
      </div>
      <div className="fld">
        <label className="lbl" htmlFor="cf-email">
          {t('email')}
        </label>
        <input className="inp" type="email" autoComplete="email" placeholder={t('emailPlaceholder')} required {...field('email')} />
        {err('email')}
      </div>
      {showTopic && (
        <div className="fld" style={{ gridColumn: '1 / -1' }}>
          <label className="lbl" htmlFor="cf-topic">
            {t('topic')}
          </label>
          <select className="inp" id="cf-topic" name="topic" defaultValue={defaultTopic}>
            {INQUIRY_TOPICS.map((k) => (
              <option key={k} value={k}>
                {t(`topics.${k}`)}
              </option>
            ))}
          </select>
        </div>
      )}
      {products.length > 0 && (
        <div className="fld" style={{ gridColumn: '1 / -1' }}>
          <label className="lbl" htmlFor="cf-product">
            {t('product')}
          </label>
          <select className="inp" id="cf-product" name="productId" defaultValue={defaultProductId ?? ''}>
            <option value="">{t('noProduct')}</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="fld" style={{ gridColumn: '1 / -1' }}>
        <label className="lbl" htmlFor="cf-message">
          {t('message')}
        </label>
        <textarea className="inp" placeholder={t('messagePlaceholder')} style={{ height: 112 }} required {...field('message')} />
        {err('message')}
      </div>
      <div aria-hidden style={{ position: 'absolute', insetInlineStart: -10000 }}>
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p className="cap" style={{ gridColumn: '1 / -1' }}>
        {t('privacy')}{' '}
        <Link href={{ pathname: '/[page]', params: { page: LEGAL_SLUGS.datenschutz[locale as 'de'] } }}>{t('privacyLink')}</Link>
      </p>
      {status === 'error' && serverError && (
        <p className="alert alert-err" role="alert" style={{ gridColumn: '1 / -1' }}>
          {serverError}
        </p>
      )}
      <button className="btn btn-p" type="submit" style={{ gridColumn: '1 / -1' }} disabled={status === 'sending'}>
        {status === 'sending' ? t('sending') : t('send')} <ArrowRight size={18} strokeWidth={1.5} className="flip" aria-hidden />
      </button>
    </form>
  );
}
