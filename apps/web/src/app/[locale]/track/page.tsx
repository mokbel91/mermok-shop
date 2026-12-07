import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import clsx from 'clsx';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { OrderTracker } from '@/components/content/OrderTracker';
import styles from '@/components/content/content.module.css';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'account.track' });
  return pageMetadata({ locale, pathname: '/track', title: t('title'), description: t('lead') });
}

/** Order status by order number, linked from the footer. */
export default async function TrackPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'account.track' });
  return (
    <section className={clsx('wrap', styles.narrow)}>
      <Breadcrumbs locale={locale} items={[{ label: t('title') }]} />
      <h1 className="h1">{t('title')}</h1>
      <p className="body muted" style={{ marginTop: 8 }}>
        {t('lead')}
      </p>
      <div style={{ marginTop: 24 }}>
        <OrderTracker />
      </div>
    </section>
  );
}
