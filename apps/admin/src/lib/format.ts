import { formatPrice, type Locale } from '@mermok/shared';
import { i18n } from '@/providers/i18n';

const lang = () => (['de', 'en', 'ar'].includes(i18n.language) ? (i18n.language as Locale) : 'de');

/** Integer cents → "79,00 €" in the admin's language. */
export const euro = (cents: number | null | undefined) => (cents == null ? '–' : formatPrice(cents, lang()));

export const dateTime = (iso: string | Date | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-u-nu-latn' : lang() === 'en' ? 'en-GB' : 'de-DE', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Europe/Berlin',
      }).format(new Date(iso))
    : '–';

/** € input (number) ↔ cents. */
export const toCents = (eur: number | null | undefined) => (eur == null || Number.isNaN(eur) ? null : Math.round(eur * 100));
export const toEur = (cents: number | null | undefined) => (cents == null ? null : cents / 100);

export const STATUS_COLOR: Record<string, string> = {
  NEW: 'gold',
  CONFIRMED: 'blue',
  AWAITING_PAYMENT: 'orange',
  PAID: 'green',
  SHIPPED: 'cyan',
  COMPLETED: 'default',
  CANCELLED: 'red',
  DRAFT: 'default',
  PUBLISHED: 'green',
  ARCHIVED: 'red',
  OPEN: 'gold',
  ANSWERED: 'blue',
  CLOSED: 'default',
};
