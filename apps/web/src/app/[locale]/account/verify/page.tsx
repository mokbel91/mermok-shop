import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { VerifyEmail } from '@/components/account/AuthForms';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'account.meta' });
  return pageMetadata({ locale, pathname: '/account/verify', title: t('verify'), noindex: true });
}

/** Target of the confirmation link in the registration e-mail. */
export default async function VerifyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <section className="wrap">
      <Suspense>
        <VerifyEmail />
      </Suspense>
    </section>
  );
}
