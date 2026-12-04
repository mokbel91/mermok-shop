import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import clsx from 'clsx';
import { formatDate, type Locale, type PageDto } from '@mermok/shared';
import { ApiNotFound, getPageBySlug } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { LocaleAlternates } from '@/components/providers/LocaleAlternates';
import styles from '@/components/content/content.module.css';

type Props = { params: Promise<{ locale: Locale; page: string }> };

/** Pages that are rendered elsewhere and must not be reachable as CMS slugs. */
const HIDDEN_KEYS = new Set(['home']);

async function load(locale: Locale, slug: string): Promise<PageDto | null> {
  try {
    const page = await getPageBySlug(locale, decodeURIComponent(slug));
    return HIDDEN_KEYS.has(page.key) ? null : page;
  } catch (e) {
    if (e instanceof ApiNotFound) return null;
    throw e;
  }
}

const perLocale = (page: PageDto) =>
  Object.fromEntries(Object.entries(page.slugs).map(([l, slug]) => [l, { page: slug as string }])) as Partial<
    Record<Locale, { page: string }>
  >;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, page: slug } = await params;
  const page = await load(locale, slug);
  if (!page) return {};
  return pageMetadata({
    locale,
    pathname: '/[page]',
    params: perLocale(page),
    title: page.seoTitle?.replace(/\s*\|\s*Mermok$/, '') || page.title,
    description: page.seoDescription ?? undefined,
  });
}

/** CMS / legal pages (Impressum, Datenschutz, AGB, Widerrufsbelehrung, Versand …) – FR-46. */
export default async function CmsPage({ params }: Props) {
  const { locale, page: slug } = await params;
  setRequestLocale(locale);
  const page = await load(locale, slug);
  if (!page) notFound();
  const t = await getTranslations({ locale, namespace: 'content.legal' });

  return (
    <article className={clsx('wrap', styles.narrow)} style={{ paddingBottom: 88 }}>
      <LocaleAlternates params={perLocale(page)} />
      <Breadcrumbs locale={locale} items={[{ label: page.title }]} />
      <h1 className="h1">{page.title}</h1>
      <p className="cap" style={{ marginTop: 10 }}>
        {t('updated', { date: formatDate(page.updatedAt, locale) })}
      </p>
      <div className="prose-mk" style={{ marginTop: 32 }}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            // Page title is the only h1; demote any markdown h1.
            h1: ({ children }) => <h2>{children}</h2>,
            table: ({ children }) => (
              <div className="tbl-wrap">
                <table>{children}</table>
              </div>
            ),
          }}
        >
          {page.body}
        </ReactMarkdown>
      </div>
    </article>
  );
}
