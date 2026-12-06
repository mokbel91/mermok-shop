'use client';

import { useCallback, useEffect, useState } from 'react';
import { newsletterSchema, type Address } from '@mermok/shared';

/** Checkout form state, kept in sessionStorage so steps survive reloads (but not the session). */
export interface CheckoutState {
  email: string;
  shippingAddress: Partial<Address>;
  billingSameAsShipping: boolean;
  billingAddress: Partial<Address>;
  wantsAccount: boolean;
  cardMessage: string;
  note: string;
  customerType: 'PRIVATE' | 'BUSINESS';
  vatId: string;
}

const KEY = 'mk_checkout_v1';

export const EMPTY_ADDRESS: Partial<Address> = {
  firstName: '',
  lastName: '',
  company: '',
  street: '',
  houseNumber: '',
  addressLine2: '',
  postalCode: '',
  city: '',
  country: 'DE',
  phone: '',
};

const EMPTY: CheckoutState = {
  email: '',
  shippingAddress: EMPTY_ADDRESS,
  billingSameAsShipping: true,
  billingAddress: EMPTY_ADDRESS,
  wantsAccount: false,
  cardMessage: '',
  note: '',
  customerType: 'PRIVATE',
  vatId: '',
};

export function readCheckout(): CheckoutState {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function writeCheckout(state: CheckoutState) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable */
  }
}

export function clearCheckout() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function useCheckoutState() {
  const [state, setState] = useState<CheckoutState>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setState(readCheckout());
    setLoaded(true);
  }, []);
  const update = useCallback((patch: Partial<CheckoutState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      writeCheckout(next);
      return next;
    });
  }, []);
  return { state, update, loaded };
}

/** Adds business days (Mon–Fri) to a date. */
export function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) added++;
  }
  return d;
}

export function formatAddressLines(a: Partial<Address> | Record<string, string | undefined>): string[] {
  return [
    [a.firstName, a.lastName].filter(Boolean).join(' '),
    a.company || '',
    [a.street, a.houseNumber].filter(Boolean).join(' '),
    a.addressLine2 || '',
    [a.postalCode, a.city].filter(Boolean).join(' '),
  ].filter(Boolean);
}

/** Email check reusing the shared zod schema (web does not depend on zod directly). */
export function isEmail(value: string): boolean {
  return newsletterSchema.shape.email.safeParse(value).success;
}
