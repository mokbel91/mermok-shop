import { Hand, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { formatPrice, type Locale } from '@mermok/shared';

/** FR-10: handmade, 100% copper, free shipping threshold, 14-day returns. */
export async function TrustBar({ locale, freeShippingThresholdCents }: { locale: Locale; freeShippingThresholdCents: number }) {
  const t = await getTranslations({ locale, namespace: 'common.trust' });
  const items = [
    { icon: Hand, title: t('handmade'), text: t('handmadeText') },
    { icon: ShieldCheck, title: t('copper'), text: t('copperText') },
    { icon: Truck, title: t('shipping'), text: t('shippingText', { amount: formatPrice(freeShippingThresholdCents, locale) }) },
    { icon: RotateCcw, title: t('returns'), text: t('returnsText') },
  ];
  return (
    <div className="panel" style={{ padding: 'clamp(18px, 5vw, 28px) clamp(16px, 5vw, 32px)' }}>
      <ul className="trust" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {items.map(({ icon: Icon, title, text }) => (
          <li className="tr" key={title}>
            <span className="ic">
              <Icon size={22} strokeWidth={1.5} aria-hidden />
            </span>
            <span>
              <b>{title}</b>
              {text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
