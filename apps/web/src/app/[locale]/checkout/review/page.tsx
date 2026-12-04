import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { ReviewStep } from '@/components/checkout/ReviewStep';
import { checkoutSettings } from '@/components/checkout/pageHelpers';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'checkout.meta' });
  return pageMetadata({ locale, pathname: '/checkout/review', title: t('review'), noindex: true });
}

export default async function CheckoutReviewPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const settings = await checkoutSettings(locale);
  return (
    <section className="wrap">
      <ReviewStep vatRate={settings.vatRate} />
    </section>
  );
}
