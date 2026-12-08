import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import clsx from 'clsx';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { OrderStatusForm } from '@/components/content/OrderStatusForm';
import styles from '@/components/content/content.module.css';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'content.orderStatus' });
  return pageMetadata({ locale, pathname: '/order-status', title: t('metaTitle'), description: t('metaDescription') });
}

/** "Where is my order?": order number + e-mail, answer on screen and by e-mail. */
export default async function OrderStatusPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'content.orderStatus' });
  return (
    <section className={clsx('wrap', styles.narrow)}>
      <Breadcrumbs locale={locale} items={[{ label: t('title') }]} />
      <h1 className="h1">{t('title')}</h1>
      <p className="body muted" style={{ marginTop: 8 }}>
        {t('lead')}
      </p>
      <OrderStatusForm />
    </section>
  );
}
