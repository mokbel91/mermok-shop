import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { TrustBar } from '@/components/sections/TrustBar';
import { CartView } from '@/components/checkout/CartView';
import { checkoutSettings } from '@/components/checkout/pageHelpers';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'cart' });
  return pageMetadata({ locale, pathname: '/cart', title: t('metaTitle'), noindex: true });
}

export default async function CartPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, settings] = await Promise.all([getTranslations({ locale, namespace: 'cart' }), checkoutSettings(locale)]);
  return (
    <section className="wrap">
      <Breadcrumbs locale={locale} items={[{ label: t('metaTitle') }]} />
      <CartView
        giftWrapCents={settings.giftWrapCents}
        vatRate={settings.vatRate}
        trust={<TrustBar locale={locale} freeShippingThresholdCents={settings.freeShippingThresholdCents} />}
      />
    </section>
  );
}
