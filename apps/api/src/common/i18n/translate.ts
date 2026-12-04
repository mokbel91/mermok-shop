import { DEFAULT_LOCALE, LOCALES, type Locale } from '@mermok/shared';

type WithLocale = { locale: string };

/**
 * Merge a translation for `locale` with the German fallback, field by field.
 * Empty strings/nulls in the requested locale fall back to `de`.
 */
export function pickTranslation<T extends WithLocale>(
  translations: T[] | undefined,
  locale: Locale,
): T | undefined {
  if (!translations?.length) return undefined;
  const primary = translations.find((t) => t.locale === locale);
  const fallback =
    translations.find((t) => t.locale === DEFAULT_LOCALE) ?? translations[0];
  if (!primary) return fallback;
  if (primary === fallback) return primary;
  const merged = { ...fallback } as Record<string, unknown>;
  for (const [k, v] of Object.entries(primary)) {
    if (v !== null && v !== undefined && v !== '') merged[k] = v;
  }
  return merged as T;
}

/** Map of locale -> slug, for the language switcher and hreflang. */
export function slugsOf(translations: Array<WithLocale & { slug: string }> | undefined) {
  const out: Partial<Record<Locale, string>> = {};
  for (const t of translations ?? []) {
    if ((LOCALES as readonly string[]).includes(t.locale)) out[t.locale as Locale] = t.slug;
  }
  return out;
}

export function availableLocalesOf(translations: WithLocale[] | undefined): Locale[] {
  return LOCALES.filter((l) => translations?.some((t) => t.locale === l));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9؀-ۿ]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}
