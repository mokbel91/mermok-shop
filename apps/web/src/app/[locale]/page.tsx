import Image from 'next/image';
import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { formatPrice, type CategoryDto, type Locale, type ProductListItemDto } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { getCategories, getHomeBlocks, getProducts, getSettings } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { ContactForm } from '@/components/sections/ContactForm';
import { ProcessStrip } from '@/components/sections/ProcessStrip';
import { ProductCarousel } from '@/components/sections/ProductCarousel';
import { TrustBar } from '@/components/sections/TrustBar';
import { VideoBanner } from '@/components/sections/VideoBanner';
import { SectionTitle } from '@/components/ui/SectionTitle';
import styles from './home.module.css';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home.meta' });
  return {
    ...pageMetadata({ locale, pathname: '/', title: t('title'), description: t('description') }),
    title: { absolute: `Mermok – ${t('title')}` },
  };
}

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    return fallback;
  }
}

const emptyPage = { items: [] as ProductListItemDto[], total: 0, page: 1, pageSize: 0 };

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, blocks, featured, all, categories, settings] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    safe(getHomeBlocks(locale), {}),
    safe(getProducts(locale, { featured: true, pageSize: 8 }), emptyPage),
    safe(getProducts(locale, { pageSize: 48 }), emptyPage),
    safe<CategoryDto[]>(getCategories(locale), []),
    getSettings(locale).catch(() => null),
  ]);
  const bestseller = featured.items.find((p) => p.badge === 'BESTSELLER') ?? featured.items[0];
  const threshold = settings?.freeShippingThresholdCents ?? 10000;

  return (
    <>
      {/* ───── Hero (FR-06) ───── */}
      <section className="wrap" style={{ paddingTop: 40, paddingBottom: 56 }}>
        <div className="split" style={{ gap: 56 }}>
          <div>
            <p className="eyebrow">{blocks.heroEyebrow || t('hero.eyebrow')}</p>
            <h1 className="hero-h">{blocks.heroTitle || t('hero.title')}</h1>
            <i aria-hidden style={{ display: 'block', width: 64, height: 1, background: 'var(--color-copper-500)', margin: '24px 0' }} />
            <p className="serif hero-tagline" style={{ fontSize: 24, fontStyle: 'italic', color: 'var(--color-ink-700)', margin: 0 }}>
              {blocks.heroTagline || t('hero.tagline')}
            </p>
            <p className="body" style={{ marginTop: 16, maxWidth: 460 }}>
              {blocks.heroText || t('hero.text')}
            </p>
            <div style={{ display: 'flex', gap: 12, marginTop: 32, flexWrap: 'wrap' }}>
              <Link className="btn btn-p btn-wm" href="/shop">
                {t('hero.cta')} <ArrowRight size={18} strokeWidth={1.5} className="flip" aria-hidden />
              </Link>
              <Link className="btn btn-s btn-wm" href="/manufacturing">
                {t('hero.secondary')}
              </Link>
            </div>
          </div>
          <div style={{ position: 'relative' }}>
            <div className={styles.heroImg}>
              <Image src="/images/hero.jpg" alt={t('hero.imageAlt')} fill priority sizes="(max-width: 900px) 100vw, 600px" style={{ objectFit: 'cover' }} />
            </div>
            {bestseller && (
              <Link href={{ pathname: '/p/[slug]', params: { slug: bestseller.slug } }} className={`panel hide-m ${styles.floatPanel}`}>
                {bestseller.images[0] && (
                  <Image src={bestseller.images[0].url} alt="" width={52} height={52} style={{ borderRadius: 8, objectFit: 'cover' }} />
                )}
                <span>
                  <span className="cap" style={{ display: 'block' }}>
                    {t('hero.bestseller')}
                  </span>
                  <b className="serif" style={{ fontSize: 18 }}>
                    {bestseller.name}
                  </b>
                  <span style={{ display: 'block', fontWeight: 600, fontSize: 14 }}>{formatPrice(bestseller.priceCents, locale)}</span>
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ───── Trust bar (FR-10) ───── */}
      <section className="wrap">
        <TrustBar locale={locale} freeShippingThresholdCents={threshold} />
      </section>

      {/* ───── Featured carousel (FR-07) ───── */}
      {featured.items.length > 0 && (
        <section className="sec">
          <div className="wrap">
            <SectionTitle eyebrow={t('featured.eyebrow')} title={t('featured.title')} />
            <ProductCarousel products={featured.items} />
            <div style={{ textAlign: 'center', marginTop: 28 }}>
              <Link className="lnk" href="/shop">
                {t('featured.viewAll', { count: all.total })}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ───── Category tiles (FR-08) ───── */}
      {categories.length > 0 && (
        <section className="sec sec-alt">
          <div className="wrap">
            <SectionTitle eyebrow={t('categories.eyebrow')} title={t('categories.title')} />
            <div className="g3">
              {categories.map((c) => (
                <CategoryTile key={c.id} category={c} locale={locale} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ───── Craft film + process (FR-09) ───── */}
      <section className="sec">
        <div className="wrap">
          <VideoBanner />
          <div style={{ marginTop: 72 }}>
            <ProcessStrip locale={locale} />
          </div>
        </div>
      </section>

      {/* ───── Story ───── */}
      <section className="sec sec-alt">
        <div className="wrap split">
          <div className={styles.storyImg}>
            <Image src="/images/vase.jpg" alt={t('story.imageAlt')} fill sizes="(max-width: 900px) 100vw, 600px" style={{ objectFit: 'cover' }} />
          </div>
          <div>
            <p className="eyebrow">{t('story.eyebrow')}</p>
            <h2 className="h2">{t('story.title')}</h2>
            <p className="body" style={{ marginTop: 18 }}>
              {t('story.text')}
            </p>
            <dl style={{ display: 'flex', gap: 40, margin: '28px 0 32px', flexWrap: 'wrap' }}>
              {[
                ['38', t('story.years')],
                ['12', t('story.artisans')],
                ['100%', t('story.copper')],
              ].map(([n, label]) => (
                <div key={label} style={{ display: 'flex', flexDirection: 'column-reverse' }}>
                  <dt className="cap">{label}</dt>
                  <dd className="serif" style={{ margin: 0, fontSize: 40, fontWeight: 600, color: 'var(--color-copper-700)' }}>
                    {n}
                  </dd>
                </div>
              ))}
            </dl>
            <Link className="btn btn-s" href="/about">
              {t('story.cta')}
            </Link>
          </div>
        </div>
      </section>

      {/* ───── Contact / custom request (FR-11) ───── */}
      <section className="sec">
        <div className="wrap">
          <div className={`panel ${styles.contact}`}>
            <div className={`hide-m ${styles.contactImg}`}>
              <Image src="/images/vase.jpg" alt="" fill sizes="240px" style={{ objectFit: 'cover' }} />
            </div>
            <div className={styles.contactText}>
              <h2 className="h2" style={{ fontSize: 36 }}>
                {t('contact.title')}
              </h2>
              <p className="body" style={{ margin: '12px 0 24px' }}>
                {t('contact.text')}
              </p>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 14, fontSize: 15 }}>
                <li style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <Mail size={20} strokeWidth={1.5} aria-hidden />
                  <a href={`mailto:${settings?.contactEmail ?? 'hello@mermok.de'}`} style={{ color: 'inherit' }}>
                    {settings?.contactEmail ?? 'hello@mermok.de'}
                  </a>
                </li>
                {settings?.contactPhone && (
                  <li style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <Phone size={20} strokeWidth={1.5} aria-hidden /> <span dir="ltr">{settings.contactPhone}</span>
                  </li>
                )}
                <li style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <MapPin size={20} strokeWidth={1.5} aria-hidden /> {t('contact.workshop', { address: settings?.workshopAddress ?? 'Cairo, Egypt' })}
                </li>
              </ul>
            </div>
            <div className={styles.contactForm}>
              <ContactForm products={all.items.map((p) => ({ id: p.id, name: p.name }))} defaultTopic="CUSTOM" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function CategoryTile({ category, locale }: { category: CategoryDto; locale: Locale }) {
  return (
    <Link href={{ pathname: '/shop/[category]', params: { category: category.slug } }} className={styles.tile}>
      {category.image && <Image src={category.image.url} alt="" fill sizes="(max-width: 900px) 50vw, 400px" style={{ objectFit: 'cover' }} />}
      <span className={styles.tileLabel}>
        <span>
          <span className="h4" style={{ display: 'block' }}>
            {category.name}
          </span>
          <TilePieces count={category.productCount} locale={locale} />
        </span>
        <ArrowRight size={20} strokeWidth={1.5} className="flip" aria-hidden />
      </span>
    </Link>
  );
}

async function TilePieces({ count, locale }: { count: number; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'common.mega' });
  return <span className="cap">{t('pieces', { count })}</span>;
}
