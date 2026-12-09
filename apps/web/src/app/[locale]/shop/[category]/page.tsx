import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { CategoryDto, Locale } from '@mermok/shared';
import { getCategories } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { LocaleAlternates } from '@/components/providers/LocaleAlternates';
import { ShopView } from '@/components/catalog/ShopView';
import { activeCount, parseShopParams } from '@/components/catalog/shop-params';

type Props = {
  params: Promise<{ locale: Locale; category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function findCategory(locale: Locale, slug: string): Promise<{ category?: CategoryDto; all: CategoryDto[] }> {
  const all = await getCategories(locale);
  const decoded = decodeURIComponent(slug);
  const category = all.find((c) => c.slug === decoded || Object.values(c.slugs).includes(decoded) || c.key === decoded);
  return { category, all };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, category: slug } = await params;
  const { category } = await findCategory(locale, slug);
  if (!category) return {};
  const filters = parseShopParams(await searchParams);
  const t = await getTranslations({ locale, namespace: 'shop.meta' });
  const perLocale = Object.fromEntries(Object.entries(category.slugs).map(([l, s]) => [l, { category: s as string }]));
  return pageMetadata({
    locale,
    pathname: '/shop/[category]',
    params: perLocale,
    title: t('categoryTitle', { category: category.name }),
    description: t('categoryDescription', { category: category.name }),
    image: category.image?.url,
    noindex: activeCount(filters) > 0 || filters.sort !== 'featured',
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { locale, category: slug } = await params;
  setRequestLocale(locale);
  const { category, all } = await findCategory(locale, slug);
  if (!category) notFound();
  const filters = parseShopParams(await searchParams);
  const alternates = Object.fromEntries(Object.entries(category.slugs).map(([l, s]) => [l, { category: s as string }]));
  return (
    <>
      <LocaleAlternates params={alternates} />
      <ShopView locale={locale} filters={{ ...filters, categories: [] }} categories={all} routeCategory={category} />
    </>
  );
}
