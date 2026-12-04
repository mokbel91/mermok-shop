import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { AddressStep } from '@/components/checkout/AddressStep';
import { checkoutSettings } from '@/components/checkout/pageHelpers';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'checkout.meta' });
  return pageMetadata({ locale, pathname: '/checkout', title: t('address'), noindex: true });
}

export default async function CheckoutAddressPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const settings = await checkoutSettings(locale);
  return (
    <section className="wrap">
      <AddressStep vatRate={settings.vatRate} />
    </section>
  );
}
