'use client';

import { CheckCircle2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { isEmail } from '@/components/checkout/checkoutState';
import { Link, useRouter } from '@/i18n/navigation';
import { LEGAL_SLUGS } from '@/i18n/routing';
import { api, ApiError } from '@/lib/client-api';
import { useAuth } from '@/components/providers/AuthProvider';

type Errors = Record<string, string | undefined>;

/** Same rule as the API (password-policy.ts): at least 10 characters; common passwords are refused there. */
export const PASSWORD_MIN = 10;

/** Only allow same-site relative redirects after login. */
function safeNext(raw: string | null): string {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/account';
}

function Card({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  const t = useTranslations('account');
  return (
    <div style={{ maxWidth: 480, marginInline: 'auto', paddingBlock: '48px 96px' }}>
      <p className="eyebrow">{t('eyebrow')}</p>
      <h1 className="h1">{title}</h1>
      {intro && (
        <p className="body muted" style={{ marginTop: 10 }}>
          {intro}
        </p>
      )}
      <div className="sum" style={{ marginTop: 28 }}>
        {children}
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  hint,
  ...input
}: { id: string; label: string; error?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const describedBy = [error ? `${id}-err` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="fld">
      <label className="lbl" htmlFor={id}>
        {label}
      </label>
      <input id={id} name={id} className="inp" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {hint && (
        <span className="cap" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <p className="err" id={`${id}-err`}>
          {error}
        </p>
      )}
    </div>
  );
}

const formStyle = { display: 'flex', flexDirection: 'column' as const, gap: 16 };

export function LoginForm() {
  const t = useTranslations('account.login');
  const te = useTranslations('common.errors');
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const { login, customer, ready } = useAuth();
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // @ts-expect-error -- `next` is a validated internal path
    if (ready && customer) router.replace(next);
  }, [ready, customer, next, router]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get('login-email') ?? '').trim();
    const password = String(fd.get('login-password') ?? '');
    const errs: Errors = {
      email: isEmail(email) ? undefined : te('email'),
      password: password ? undefined : te('required'),
    };
    setErrors(errs);
    if (errs.email || errs.password) return;
    setBusy(true);
    setServerError(null);
    try {
      await login(email, password);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : te('generic'));
      setBusy(false);
    }
  }

  return (
    <Card title={t('title')} intro={t('intro')}>
      <form onSubmit={onSubmit} noValidate style={formStyle}>
        {serverError && (
          <p className="alert alert-err" role="alert">
            {serverError}
          </p>
        )}
        <Field id="login-email" label={t('email')} type="email" autoComplete="email" error={errors.email} required />
        <Field id="login-password" label={t('password')} type="password" autoComplete="current-password" error={errors.password} required />
        <Link className="lnk" href="/account/password" style={{ fontSize: 14, alignSelf: 'flex-start' }}>
          {t('forgot')}
        </Link>
        <button className="btn btn-p btn-w" disabled={busy}>
          {t('submit')}
        </button>
        <p className="sm" style={{ textAlign: 'center' }}>
          {t('noAccount')}{' '}
          <Link href={{ pathname: '/account/register', query: next !== '/account' ? { next } : {} }}>{t('register')}</Link>
        </p>
      </form>
    </Card>
  );
}

export function RegisterForm() {
  const t = useTranslations('account.register');
  const te = useTranslations('common.errors');
  const locale = useLocale() as 'de';
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const { register, customer, ready } = useAuth();
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    // @ts-expect-error -- `next` is a validated internal path
    if (ready && customer) router.replace(next);
  }, [ready, customer, next, router]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = {
      website: String(fd.get('website') ?? ''),
      firstName: String(fd.get('reg-first') ?? '').trim(),
      lastName: String(fd.get('reg-last') ?? '').trim(),
      email: String(fd.get('reg-email') ?? '').trim(),
      password: String(fd.get('reg-password') ?? ''),
      marketingConsent: fd.get('reg-marketing') === 'on',
      locale,
    };
    const errs: Errors = {
      email: isEmail(input.email) ? undefined : te('email'),
      password: input.password.length >= PASSWORD_MIN ? undefined : te('minLength', { min: PASSWORD_MIN }),
    };
    setErrors(errs);
    if (errs.email || errs.password) return;
    setBusy(true);
    setServerError(null);
    try {
      await register(input);
      setSent(input.email);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : te('generic'));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <Card title={t('checkMailTitle')}>
        <p className="alert alert-ok" role="status">
          <CheckCircle2 size={20} strokeWidth={1.5} aria-hidden /> {t('checkMailText', { email: sent })}
        </p>
      </Card>
    );
  }

  return (
    <Card title={t('title')} intro={t('intro')}>
      <form onSubmit={onSubmit} noValidate style={formStyle}>
        {serverError && (
          <p className="alert alert-err" role="alert">
            {serverError}
          </p>
        )}
        <div className="g2" style={{ gap: 16 }}>
          <Field id="reg-first" label={t('firstName')} autoComplete="given-name" />
          <Field id="reg-last" label={t('lastName')} autoComplete="family-name" />
        </div>
        <Field id="reg-email" label={t('email')} type="email" autoComplete="email" error={errors.email} required />
        <Field id="reg-password" label={t('password')} type="password" autoComplete="new-password" hint={t('passwordHint')} error={errors.password} required minLength={PASSWORD_MIN} />
        {/* honeypot for bots – hidden from people and screen readers */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
        <label className="chk">
          <input type="checkbox" name="reg-marketing" />
          {t('marketing')}
        </label>
        <p className="cap">
          {t.rich('privacy', {
            link: (c) => <Link href={{ pathname: '/[page]', params: { page: LEGAL_SLUGS.datenschutz[locale] } }}>{c}</Link>,
          })}
        </p>
        <button className="btn btn-p btn-w" disabled={busy}>
          {t('submit')}
        </button>
        <p className="sm" style={{ textAlign: 'center' }}>
          {t('hasAccount')} <Link href="/account/login">{t('signIn')}</Link>
        </p>
      </form>
    </Card>
  );
}

/** Request a reset link, or set a new password with ?token= from the email. */
export function PasswordForm() {
  const t = useTranslations('account.password');
  const te = useTranslations('common.errors');
  const locale = useLocale();
  const token = useSearchParams().get('token');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function requestLink(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('pw-email') ?? '').trim();
    if (!isEmail(email)) {
      setError(te('email'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api('/auth/reset', { body: { email, kind: 'customer' }, locale });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : te('generic'));
    } finally {
      setBusy(false);
    }
  }

  async function setPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get('pw-new') ?? '');
    const confirm = String(fd.get('pw-confirm') ?? '');
    if (password.length < PASSWORD_MIN) return setError(te('minLength', { min: PASSWORD_MIN }));
    if (password !== confirm) return setError(t('mismatch'));
    setBusy(true);
    setError(null);
    try {
      await api('/auth/reset/confirm', { body: { token, password }, locale });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : te('generic'));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Card title={token ? t('newTitle') : t('title')}>
        <p className="alert alert-ok" role="status">
          <CheckCircle2 size={20} strokeWidth={1.5} aria-hidden /> {token ? t('done') : t('sent')}
        </p>
        <Link className="btn btn-s btn-w" href="/account/login" style={{ marginTop: 16 }}>
          {t('toLogin')}
        </Link>
      </Card>
    );
  }

  return token ? (
    <Card title={t('newTitle')}>
      <form onSubmit={setPassword} noValidate style={formStyle}>
        {error && (
          <p className="alert alert-err" role="alert">
            {error}
          </p>
        )}
        <Field id="pw-new" label={t('newPassword')} type="password" autoComplete="new-password" minLength={PASSWORD_MIN} required />
        <Field id="pw-confirm" label={t('confirm')} type="password" autoComplete="new-password" minLength={PASSWORD_MIN} required />
        <button className="btn btn-p btn-w" disabled={busy}>
          {t('save')}
        </button>
      </form>
    </Card>
  ) : (
    <Card title={t('title')} intro={t('intro')}>
      <form onSubmit={requestLink} noValidate style={formStyle}>
        {error && (
          <p className="alert alert-err" role="alert">
            {error}
          </p>
        )}
        <Field id="pw-email" label={t('email')} type="email" autoComplete="email" required />
        <button className="btn btn-p btn-w" disabled={busy}>
          {t('submit')}
        </button>
        <Link className="lnk" href="/account/login" style={{ fontSize: 14, textAlign: 'center' }}>
          {t('toLogin')}
        </Link>
      </form>
    </Card>
  );
}

/** Landing page of the confirmation e-mail: confirms the address and signs the customer in. */
export function VerifyEmail() {
  const t = useTranslations('account.verify');
  const te = useTranslations('common.errors');
  const token = useSearchParams().get('token');
  const { refresh } = useAuth();
  const [state, setState] = useState<'busy' | 'ok' | 'error'>(token ? 'busy' : 'error');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let gone = false;
    api('/auth/verify', { body: { token } })
      .then(async () => {
        await refresh();
        if (!gone) setState('ok');
      })
      .catch((err) => {
        if (gone) return;
        setMessage(err instanceof ApiError ? err.message : te('generic'));
        setState('error');
      });
    return () => {
      gone = true;
    };
  }, [token, refresh, te]);

  return (
    <Card title={t('title')}>
      {state === 'busy' && (
        <p className="body muted" role="status">
          {t('busy')}
        </p>
      )}
      {state === 'ok' && (
        <>
          <p className="alert alert-ok" role="status">
            <CheckCircle2 size={20} strokeWidth={1.5} aria-hidden /> {t('ok')}
          </p>
          <Link className="btn btn-p btn-w" href="/account">
            {t('toAccount')}
          </Link>
        </>
      )}
      {state === 'error' && (
        <>
          <p className="alert alert-err" role="alert">
            {message ?? t('missing')}
          </p>
          <Link className="btn btn-s btn-w" href="/account/login">
            {t('toLogin')}
          </Link>
        </>
      )}
    </Card>
  );
}
