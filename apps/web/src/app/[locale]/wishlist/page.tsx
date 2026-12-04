import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@mermok/shared';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { WishlistView } from '@/components/catalog/WishlistView';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'shop.wishlist' });
  return pageMetadata({ locale, pathname: '/wishlist', title: t('metaTitle'), noindex: true });
}

export default async function WishlistPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'shop.wishlist' });
  return (
    <section className="wrap" style={{ paddingBottom: 88 }}>
      <Breadcrumbs locale={locale} items={[{ label: t('metaTitle') }]} />
      <WishlistView />
    </section>
  );
}
