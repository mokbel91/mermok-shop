'use client';

import { useLocale } from 'next-intl';
import { formatPrice, type Locale } from '@mermok/shared';

/** Formats integer cents for the current locale: 79,00 € / €79.00. */
export function Price({ cents, className }: { cents: number; className?: string }) {
  const locale = useLocale() as Locale;
  return <span className={className}>{formatPrice(cents, locale)}</span>;
}

export function usePrice() {
  const locale = useLocale() as Locale;
  return (cents: number) => formatPrice(cents, locale);
}
