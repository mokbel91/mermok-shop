import { ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Fragment, type ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import { SITE_URL } from '@/lib/format';
import { JsonLd } from '@/components/seo/JsonLd';

type Href = ComponentProps<typeof Link>['href'];

export interface Crumb {
  label: string;
  href?: Href;
  /** Absolute URL for BreadcrumbList JSON-LD (optional). */
  url?: string;
}

/** Breadcrumb trail + BreadcrumbList structured data (NFR-07). */
export async function Breadcrumbs({ items, locale }: { items: Crumb[]; locale: string }) {
  const t = await getTranslations({ locale, namespace: 'common.breadcrumb' });
  const all: Crumb[] = [{ label: t('home'), href: '/', url: `${SITE_URL}/${locale}` }, ...items];
  return (
    <>
      <nav className="crumb" aria-label={t('label')}>
        {all.map((c, i) => (
          <Fragment key={i}>
            {i > 0 && <ChevronRight size={14} strokeWidth={1.5} className="flip" aria-hidden />}
            {c.href && i < all.length - 1 ? (
              <Link href={c.href}>{c.label}</Link>
            ) : (
              <span aria-current={i === all.length - 1 ? 'page' : undefined}>{c.label}</span>
            )}
          </Fragment>
        ))}
      </nav>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: all.map((c, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: c.label,
            ...(c.url ? { item: c.url } : {}),
          })),
        }}
      />
    </>
  );
}
