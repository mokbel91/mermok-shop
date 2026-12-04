import { INTL_LOCALE, type Locale } from './locales';

export const CURRENCY = 'EUR';
export const DEFAULT_VAT_RATE = 0.19;

/**
 * Format integer cents as a price.
 * de: "79,00 €"   en: "€79.00"   ar: "79,00 €" (Western digits)
 */
export function formatPrice(cents: number, locale: Locale): string {
  const value = cents / 100;
  if (locale === 'en') {
    return new Intl.NumberFormat('en-IE', { style: 'currency', currency: CURRENCY }).format(value);
  }
  const n = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${n} €`;
}

/** VAT contained in a gross amount (prices are always gross in Germany). */
export function vatIncludedCents(grossCents: number, rate: number = DEFAULT_VAT_RATE): number {
  return Math.round(grossCents - grossCents / (1 + rate));
}

export function formatDate(
  date: Date | string,
  locale: Locale,
  opts?: Intl.DateTimeFormatOptions,
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(
    INTL_LOCALE[locale],
    opts ?? { day: 'numeric', month: 'long', year: 'numeric' },
  ).format(d);
}
