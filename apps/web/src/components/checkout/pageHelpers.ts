import 'server-only';
import type { Locale, SiteSettingsDto } from '@mermok/shared';
import { getSettings } from '@/lib/api';

const FALLBACK: Pick<SiteSettingsDto, 'vatRate' | 'giftWrapCents' | 'shippingStandardCents' | 'freeShippingThresholdCents' | 'contactEmail'> = {
  vatRate: 0.19,
  giftWrapCents: 490,
  shippingStandardCents: 490,
  freeShippingThresholdCents: 10000,
  contactEmail: 'vertrieb@mermok.de',
};

/** Shop settings for cart/checkout pages, with safe defaults if the API is unreachable. */
export async function checkoutSettings(locale: Locale) {
  try {
    return { ...FALLBACK, ...(await getSettings(locale)) };
  } catch {
    return FALLBACK;
  }
}
