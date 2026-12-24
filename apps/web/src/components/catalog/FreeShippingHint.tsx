'use client';

import { formatPrice, type Locale } from '@mermok/shared';
import { useTranslations } from 'next-intl';
import { useCart } from '@/components/providers/CartProvider';

/**
 * "Noch X € bis zum kostenlosen Versand" counting what is already in the cart plus this piece
 * (before: this piece's price alone, which was wrong as soon as the cart had items).
 */
export function FreeShippingHint({ productId, priceCents, thresholdCents, locale }: { productId: string; priceCents: number; thresholdCents: number; locale: Locale }) {
  const t = useTranslations('product');
  const { cart } = useCart();
  const inCart = cart?.lines?.some((l) => l.productId === productId) ?? false;
  const basket = (cart?.totals?.subtotalCents ?? 0) + (inCart ? 0 : priceCents);
  const remaining = Math.max(0, thresholdCents - basket);
  return <>{remaining > 0 ? t('freeShippingAway', { amount: formatPrice(remaining, locale) }) : t('freeShippingYes')}</>;
}
