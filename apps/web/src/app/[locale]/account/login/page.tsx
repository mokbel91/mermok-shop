import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { LoginForm } from '@/components/account/AuthForms';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'account.meta' });
  return pageMetadata({ locale, pathname: '/account/login', title: t('login'), noindex: true });
}

export default async function LoginPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <section className="wrap">
      <Suspense>
        <LoginForm />
      </Suspense>
    </section>
  );
}
