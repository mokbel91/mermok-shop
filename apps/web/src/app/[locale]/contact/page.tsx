import type { Metadata } from 'next';
import { Mail, MapPin, Phone } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import clsx from 'clsx';
import { INQUIRY_TOPICS, type FaqItemDto, type InquiryTopic, type Locale, type ProductListItemDto } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { getFaq, getProducts, getSettings } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Accordion } from '@/components/ui/Accordion';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { ContactForm } from '@/components/sections/ContactForm';
import styles from '@/components/content/content.module.css';

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ topic?: string; product?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'content.contact' });
  return pageMetadata({ locale, pathname: '/contact', title: t('metaTitle'), description: t('metaDescription') });
}

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    return fallback;
  }
}

/** Contact & custom orders (FR-40) with FAQ teaser (FR-41). ?topic=CUSTOM&product=<id|slug> prefill. */
export default async function ContactPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const [t, products, settings, faq] = await Promise.all([
    getTranslations({ locale, namespace: 'content.contact' }),
    safe(getProducts(locale, { pageSize: 48 }), { items: [] as ProductListItemDto[], total: 0, page: 1, pageSize: 48 }),
    safe(getSettings(locale), null),
    safe<FaqItemDto[]>(getFaq(locale), []),
  ]);

  const topic = (INQUIRY_TOPICS as readonly string[]).includes(String(sp.topic ?? '').toUpperCase())
    ? (String(sp.topic).toUpperCase() as InquiryTopic)
    : 'GENERAL';
  const product = sp.product ? products.items.find((p) => p.id === sp.product || Object.values(p.slugs).includes(sp.product as string)) : undefined;
  const email = settings?.contactEmail ?? 'vertrieb@mermok.de';

  const cards = [
    { icon: Mail, title: t('email'), value: <a href={`mailto:${email}`}>{email}</a>, note: t('emailNote') },
    ...(settings?.contactPhone
      ? [{ icon: Phone, title: t('phone'), value: <span dir="ltr">{settings.contactPhone}</span>, note: t('phoneNote') }]
      : []),
    { icon: MapPin, title: t('workshop'), value: settings?.workshopAddress ?? 'Cairo, Egypt', note: t('workshopNote') },
  ];

  return (
    <>
      <section className="wrap">
        <Breadcrumbs locale={locale} items={[{ label: t('title') }]} />
        <h1 className="h1">{t('title')}</h1>
        <p className="body muted" style={{ marginTop: 8, maxWidth: 640 }}>
          {t('lead')}
        </p>
      </section>

      <section className="wrap">
        <div className={styles.contactLayout}>
          <div className={clsx('panel', styles.contactForm)}>
            <ContactForm
              showTopic
              defaultTopic={product && topic === 'GENERAL' ? 'CUSTOM' : topic}
              defaultProductId={product?.id}
              products={products.items.map((p) => ({ id: p.id, name: p.name }))}
            />
          </div>
          <aside className={styles.contactAside}>
            {cards.map(({ icon: Icon, title, value, note }) => (
              <div key={title} className={clsx('sum', styles.contactCard)}>
                <span className="tr">
                  <span className="ic">
                    <Icon size={22} strokeWidth={1.5} aria-hidden />
                  </span>
                </span>
                <span className="sm">
                  <b>{title}</b>
                  {value && (
                    <>
                      <br />
                      {value}
                    </>
                  )}
                  <br />
                  <span className="cap">{note}</span>
                </span>
              </div>
            ))}
            {/* No third-party map before consent: a static, privacy-friendly placeholder. */}
            <div className={styles.map} role="img" aria-label={t('mapTitle')}>
              <span>
                <MapPin size={28} strokeWidth={1.5} aria-hidden style={{ color: 'var(--color-copper-500)' }} />
                <br />
                <b style={{ color: 'var(--color-ink-900)' }}>{t('mapTitle')}</b>
                <br />
                <span className="cap">{t('mapNote')}</span>
              </span>
            </div>
          </aside>
        </div>
      </section>

      {faq.length > 0 && (
        <section className="sec sec-alt">
          <div className={clsx('wrap', styles.narrow)}>
            <SectionTitle eyebrow={t('faqEyebrow')} title={t('faqTitle')} />
            <Accordion items={faq.slice(0, 4).map((f) => ({ id: f.id, title: f.question, content: f.answer }))} />
            <div style={{ textAlign: 'center', marginTop: 28 }}>
              <Link className="lnk" href="/faq">
                {t('faqAll')}
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
