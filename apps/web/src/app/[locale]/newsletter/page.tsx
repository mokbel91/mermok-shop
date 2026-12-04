import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { NewsletterConfirm } from '@/components/content/NewsletterConfirm';
import styles from '@/components/content/content.module.css';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ token?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'content.newsletter' });
  return pageMetadata({ locale, pathname: '/newsletter', title: t('metaTitle'), noindex: true });
}

export default async function NewsletterPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { token } = await searchParams;
  setRequestLocale(locale);
  return (
    <section className={`wrap ${styles.centered}`}>
      <NewsletterConfirm token={token} />
    </section>
  );
}
