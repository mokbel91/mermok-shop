import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import clsx from 'clsx';
import type { Locale } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { LEGAL_SLUGS } from '@/i18n/routing';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { WithdrawalFlow } from '@/components/content/WithdrawalFlow';
import styles from '@/components/content/content.module.css';

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ order?: string; email?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'content.withdrawal' });
  return pageMetadata({ locale, pathname: '/withdrawal', title: t('metaTitle'), description: t('metaDescription') });
}

/** Withdrawal button flow (§356a BGB), reachable from the footer and the account. */
export default async function WithdrawalPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'content.withdrawal' });

  return (
    <section className={clsx('wrap', styles.narrow, styles.withdrawLayout)}>
      <Breadcrumbs locale={locale} items={[{ label: t('title') }]} />
      <h1 className="h1">{t('title')}</h1>
      <p className="body muted" style={{ marginTop: 8 }}>
        {t('lead')}{' '}
        <Link href={{ pathname: '/[page]', params: { page: LEGAL_SLUGS.widerrufsbelehrung[locale] } }}>{t('policyLink')}</Link>
      </p>
      <WithdrawalFlow defaultOrder={sp.order ?? ''} defaultEmail={sp.email ?? ''} />
    </section>
  );
}
