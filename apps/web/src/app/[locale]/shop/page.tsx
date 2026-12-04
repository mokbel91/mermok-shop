import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@mermok/shared';
import { getCategories } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { ShopView } from '@/components/catalog/ShopView';
import { activeCount, parseShopParams } from '@/components/catalog/shop-params';

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const filters = parseShopParams(await searchParams);
  const t = await getTranslations({ locale, namespace: 'shop.meta' });
  return pageMetadata({
    locale,
    pathname: '/shop',
    title: t('title'),
    description: t('description'),
    // filtered/sorted variants are thin duplicates of the canonical listing
    noindex: activeCount(filters) > 0 || filters.sort !== 'featured',
  });
}

export default async function ShopPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [filters, categories] = await Promise.all([searchParams.then(parseShopParams), getCategories(locale)]);
  return <ShopView locale={locale} filters={filters} categories={categories} />;
}
