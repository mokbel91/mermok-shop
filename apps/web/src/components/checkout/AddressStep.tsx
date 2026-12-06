'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addressSchema, type Address } from '@mermok/shared';
import { Link, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/client-api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useCart } from '@/components/providers/CartProvider';
import { AddressFields, type AddressErrors } from './AddressFields';
import { CheckoutStepper } from './CheckoutStepper';
import { EMPTY_ADDRESS, isEmail, useCheckoutState } from './checkoutState';
import { OrderSummaryAside } from './OrderSummaryAside';
import s from './checkout.module.css';

type SavedAddress = Address & { id: string; isDefault: boolean };

export function useCheckoutGuard() {
  const { cart, ready } = useCart();
  const router = useRouter();
  const empty = ready && (!cart || cart.lines.length === 0);
  useEffect(() => {
    if (empty) router.replace('/cart');
  }, [empty, router]);
  return { cart: cart && cart.lines.length > 0 ? cart : null, ready };
}

export function validateAddress(a: Partial<Address>, te: (k: string) => string): AddressErrors {
  const parsed = addressSchema.safeParse({ ...a, country: 'DE' });
  if (parsed.success) return {};
  const errors: AddressErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof Address;
    if (errors[key]) continue;
    errors[key] = key === 'postalCode' ? te('postalCode') : te('required');
  }
  return errors;
}

/** Step 1 – contact & address (FR-27, FR-28). Guests allowed. */
export function AddressStep({ vatRate }: { vatRate: number }) {
  const t = useTranslations('checkout.address');
  const te = useTranslations('common.errors');
  const router = useRouter();
  const { customer } = useAuth();
  const { cart, ready } = useCheckoutGuard();
  const { state, update, loaded } = useCheckoutState();
  const [errors, setErrors] = useState<{ email?: string; shipping: AddressErrors; billing: AddressErrors }>({ shipping: {}, billing: {} });
  const prefilled = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);

  // Prefill from the signed-in customer (email + default address) once.
  useEffect(() => {
    if (!loaded || !customer || prefilled.current) return;
    prefilled.current = true;
    const patch: Parameters<typeof update>[0] = {};
    if (!state.email) patch.email = customer.email;
    const emptyAddress = !state.shippingAddress.street;
    if (emptyAddress) {
      void api<SavedAddress[]>('/me/addresses')
        .then((list) => {
          const def = list.find((a) => a.isDefault) ?? list[0];
          if (def) {
            const { id: _id, isDefault: _d, ...addr } = def;
            update({ shippingAddress: { ...EMPTY_ADDRESS, ...strip(addr) } });
          } else if (customer.firstName || customer.lastName) {
            update({ shippingAddress: { ...EMPTY_ADDRESS, firstName: customer.firstName ?? '', lastName: customer.lastName ?? '', phone: customer.phone ?? '' } });
          }
        })
        .catch(() => undefined);
    }
    if (Object.keys(patch).length) update(patch);
  }, [loaded, customer, state.email, state.shippingAddress.street, update]);

  if (!ready || !cart || !loaded) {
    return <p className="body" role="status" style={{ paddingBlock: 64 }}>{t('loading')}</p>;
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const emailOk = isEmail(state.email.trim());
    const business = state.customerType === 'BUSINESS';
    const shipping = validateAddress(state.shippingAddress, te);
    const billing = state.billingSameAsShipping ? {} : validateAddress(state.billingAddress, te);
    if (business && !state.shippingAddress.company?.trim()) shipping.company = t('companyRequired');
    if (business && !state.billingSameAsShipping && !state.billingAddress.company?.trim()) billing.company = t('companyRequired');
    const next = { email: emailOk ? undefined : te('email'), shipping, billing };
    setErrors(next);
    if (!emailOk || Object.keys(shipping).length || Object.keys(billing).length) {
      requestAnimationFrame(() => {
        errorRef.current?.focus();
        document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      });
      return;
    }
    router.push('/checkout/delivery');
  }

  const hasErrors = !!errors.email || Object.keys(errors.shipping).length > 0 || Object.keys(errors.billing).length > 0;

  return (
    <div className={s.layout}>
      <div className={s.main}>
        <CheckoutStepper current="address" />
        <div>
          <h1 className="h2">{t('title')}</h1>
          <p className="sm muted" style={{ marginTop: 8 }}>
            {customer ? (
              t('signedInAs', { email: customer.email })
            ) : (
              <>
                {t('hasAccount')} <Link href={{ pathname: '/account/login', query: { next: '/checkout' } }}>{t('signIn')}</Link> · {t('orGuest')}
              </>
            )}
          </p>
        </div>
        {hasErrors && (
          <p className="alert alert-err" role="alert" tabIndex={-1} ref={errorRef}>
            {t('fixErrors')}
          </p>
        )}
        <form onSubmit={onSubmit} noValidate className={s.formGrid}>
          <div className={`fld ${s.span6}`}>
            <label className="lbl" htmlFor="co-email">
              {t('email')} *
            </label>
            <input
              id="co-email"
              className="inp"
              type="email"
              autoComplete="email"
              value={state.email}
              onChange={(e) => update({ email: e.target.value })}
              required
              aria-required
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? 'co-email-err co-email-hint' : 'co-email-hint'}
            />
            <span className="cap" id="co-email-hint">
              {t('emailHint')}
            </span>
            {errors.email && (
              <p className="err" id="co-email-err">
                {errors.email}
              </p>
            )}
          </div>
          <fieldset className={`fld ${s.span6}`} style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="lbl">{t('customerType')}</legend>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              {(['PRIVATE', 'BUSINESS'] as const).map((type) => (
                <label key={type} className="chk">
                  <input type="radio" name="co-customer-type" checked={state.customerType === type} onChange={() => update({ customerType: type })} />
                  {type === 'PRIVATE' ? t('private') : t('business')}
                </label>
              ))}
            </div>
          </fieldset>
          {state.customerType === 'BUSINESS' && (
            <div className={`fld ${s.span6}`}>
              <label className="lbl" htmlFor="co-vat">
                {t('vatId')} {t('optional')}
              </label>
              <input id="co-vat" className="inp" autoComplete="off" value={state.vatId} onChange={(e) => update({ vatId: e.target.value })} aria-describedby="co-vat-hint" />
              <span className="cap" id="co-vat-hint">
                {t('vatIdHint')}
              </span>
            </div>
          )}
          <AddressFields prefix="ship" companyRequired={state.customerType === 'BUSINESS'} value={state.shippingAddress} errors={errors.shipping} onChange={(p) => update({ shippingAddress: { ...state.shippingAddress, ...p } })} />
          <label className={`chk ${s.span6}`}>
            <input type="checkbox" checked={state.billingSameAsShipping} onChange={(e) => update({ billingSameAsShipping: e.target.checked })} />
            {t('billingSame')}
          </label>
          {!state.billingSameAsShipping && (
            <fieldset className={`${s.span6} ${s.formGrid}`} style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="h3" style={{ marginBottom: 12 }}>
                {t('billingTitle')}
              </legend>
              <AddressFields prefix="bill" section="billing" companyRequired={state.customerType === 'BUSINESS'} value={state.billingAddress} errors={errors.billing} onChange={(p) => update({ billingAddress: { ...state.billingAddress, ...p } })} />
            </fieldset>
          )}
          {!customer && (
            <label className={`chk ${s.span6}`}>
              <input type="checkbox" checked={state.wantsAccount} onChange={(e) => update({ wantsAccount: e.target.checked })} />
              {t('createAccount')}
            </label>
          )}
          <div className={`${s.span6} ${s.actions}`} style={{ marginTop: 8 }}>
            <Link className="lnk" href="/cart" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
              <ArrowLeft size={16} strokeWidth={1.5} className="flip" aria-hidden /> {t('back')}
            </Link>
            <button className="btn btn-p btn-wm" type="submit">
              {t('continue')} <ArrowRight size={18} strokeWidth={1.5} className="flip" aria-hidden />
            </button>
          </div>
        </form>
      </div>
      <aside className={s.aside}>
        <OrderSummaryAside cart={cart} vatRate={vatRate} />
      </aside>
    </div>
  );
}

function strip(a: Record<string, unknown>): Partial<Address> {
  const out: Record<string, string> = {};
  for (const k of ['firstName', 'lastName', 'company', 'street', 'houseNumber', 'addressLine2', 'postalCode', 'city', 'phone']) {
    const v = a[k];
    out[k] = typeof v === 'string' ? v : '';
  }
  return { ...out, country: 'DE' } as Partial<Address>;
}
