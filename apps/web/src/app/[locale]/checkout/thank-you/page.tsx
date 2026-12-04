import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { ThankYou } from '@/components/checkout/ThankYou';
import { checkoutSettings } from '@/components/checkout/pageHelpers';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'checkout.meta' });
  return pageMetadata({ locale, pathname: '/checkout/thank-you', title: t('thankYou'), noindex: true });
}

export default async function ThankYouPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const settings = await checkoutSettings(locale);
  return (
    <section className="wrap">
      <Suspense>
        <ThankYou contactEmail={settings.contactEmail} vatRate={settings.vatRate} />
      </Suspense>
    </section>
  );
}
