export const LOCALES = ['de', 'en', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'de';
export const RTL_LOCALES: readonly Locale[] = ['ar'];

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function toLocale(value: unknown, fallback: Locale = DEFAULT_LOCALE): Locale {
  if (typeof value !== 'string') return fallback;
  const short = value.toLowerCase().split(/[-_,;]/)[0];
  return isLocale(short) ? short : fallback;
}

export function dirOf(locale: Locale): 'ltr' | 'rtl' {
  return RTL_LOCALES.includes(locale) ? 'rtl' : 'ltr';
}

/** Intl locale tags. Arabic uses Western (latn) digits per NFR-03. */
export const INTL_LOCALE: Record<Locale, string> = {
  de: 'de-DE',
  en: 'en-GB',
  ar: 'ar-u-nu-latn',
};

export const LOCALE_LABEL: Record<Locale, string> = { de: 'Deutsch', en: 'English', ar: 'العربية' };
