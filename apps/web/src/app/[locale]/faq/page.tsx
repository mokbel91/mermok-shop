import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import clsx from 'clsx';
import type { FaqItemDto, Locale } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { getFaq } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { Accordion } from '@/components/ui/Accordion';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { JsonLd } from '@/components/seo/JsonLd';
import styles from '@/components/content/content.module.css';

type Props = { params: Promise<{ locale: Locale }> };

const CATEGORIES = ['shipping', 'returns', 'care', 'custom'] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'content.faq' });
  return pageMetadata({ locale, pathname: '/faq', title: t('metaTitle'), description: t('metaDescription') });
}

/** FAQ grouped by category (FR-41) + FAQPage structured data. */
export default async function FaqPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'content.faq' });
  let faq: FaqItemDto[] = [];
  try {
    faq = await getFaq(locale);
  } catch {
    /* empty state */
  }
  const known = new Set<string>(CATEGORIES);
  const groups = [
    ...CATEGORIES.map((c) => ({ key: c, label: t(`categories.${c}`), items: faq.filter((f) => f.category === c) })),
    { key: 'other', label: '', items: faq.filter((f) => !known.has(f.category)) },
  ].filter((g) => g.items.length > 0);

  return (
    <div className={clsx('wrap', styles.narrow)} style={{ paddingBottom: 88 }}>
      <Breadcrumbs locale={locale} items={[{ label: t('title') }]} />
      <p className="eyebrow">{t('eyebrow')}</p>
      <h1 className="h1">{t('title')}</h1>
      <p className="body muted" style={{ marginTop: 8 }}>
        {t('lead')}
      </p>

      {groups.length === 0 && (
        <p className="body" style={{ marginTop: 40 }}>
          {t('empty')}
        </p>
      )}

      {groups.length > 1 && (
        <nav aria-label={t('title')} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 28 }}>
          {groups.map((g) =>
            g.label ? (
              <a key={g.key} className="chip" href={`#faq-${g.key}`}>
                {g.label}
              </a>
            ) : null,
          )}
        </nav>
      )}

      {groups.map((g) => (
        <section key={g.key} id={`faq-${g.key}`} style={{ marginTop: 48, scrollMarginTop: 100 }} aria-labelledby={g.label ? `faq-h-${g.key}` : undefined}>
          {g.label && (
            <h2 className="h3" id={`faq-h-${g.key}`} style={{ marginBottom: 12 }}>
              {g.label}
            </h2>
          )}
          <Accordion items={g.items.map((f) => ({ id: f.id, title: f.question, content: f.answer }))} />
        </section>
      ))}

      <div className="panel" style={{ marginTop: 64, padding: 32, borderRadius: 14, textAlign: 'center' }}>
        <h2 className="h3">{t('moreTitle')}</h2>
        <p className="body" style={{ margin: '8px 0 20px' }}>
          {t('moreText')}
        </p>
        <Link className="btn btn-p" href="/contact">
          {t('moreCta')} <ArrowRight size={18} strokeWidth={1.5} className="flip" aria-hidden />
        </Link>
      </div>

      {faq.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            inLanguage: locale,
            mainEntity: faq.map((f) => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          }}
        />
      )}
    </div>
  );
}
