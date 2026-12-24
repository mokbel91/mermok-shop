import Image from 'next/image';
import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { formatPrice, type CategoryDto, type Locale, type ProductListItemDto } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { getCategories, getProducts, getSettings } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { ContactForm } from '@/components/sections/ContactForm';
import { ProductCarousel } from '@/components/sections/ProductCarousel';
import { TrustBar } from '@/components/sections/TrustBar';
import { VideoBanner } from '@/components/sections/VideoBanner';
import { SectionTitle } from '@/components/ui/SectionTitle';
import styles from './home.module.css';
import { connection } from 'next/server';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home.meta' });
  return {
    ...pageMetadata({ locale, pathname: '/', title: t('title'), description: t('description') }),
    // brand first: "Mermok | Handgemachte Kupfer-Deko aus Ägypten & Geschenke"
    title: { absolute: `Mermok | ${t('title')}` },
  };
}

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    // API not reachable (e.g. while the image is built): render this page per request instead of
    // freezing an empty homepage into the build for the next 5 minutes
    await connection();
    return fallback;
  }
}

const emptyPage = { items: [] as ProductListItemDto[], total: 0, page: 1, pageSize: 0 };

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, featured, all, categories, settings] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    safe(getProducts(locale, { featured: true, pageSize: 8 }), emptyPage),
    safe(getProducts(locale, { pageSize: 48 }), emptyPage),
    safe<CategoryDto[]>(getCategories(locale), []),
    getSettings(locale).catch(() => null),
  ]);
  const images = await getTranslations({ locale, namespace: 'images' });
  const bestseller = featured.items.find((p) => p.badge === 'BESTSELLER') ?? featured.items[0];
  const threshold = settings?.freeShippingThresholdCents ?? 10000;

  return (
    <>
      {/* ───── Hero (FR-06) ───── */}
      <section className="wrap" style={{ paddingTop: 40, paddingBottom: 56 }}>
        <div className="split" style={{ gap: 56 }}>
          <div>
            <p className="eyebrow">{t('hero.eyebrow')}</p>
            <h1 className="hero-h">{t('hero.title')}</h1>
            <i aria-hidden style={{ display: 'block', width: 64, height: 1, background: 'var(--color-copper-500)', margin: '24px 0' }} />
            <p className="serif hero-tagline" style={{ fontSize: 24, fontStyle: 'italic', color: 'var(--color-ink-700)', margin: 0 }}>
              {t('hero.tagline')}
            </p>
            <p className="body" style={{ marginTop: 16, maxWidth: 460 }}>
              {t('hero.text')}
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
              <Image src={images('hero')} alt={t('hero.imageAlt')} fill priority sizes="(max-width: 900px) 100vw, 600px" style={{ objectFit: 'cover' }} />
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
      {/* every category with published pieces; a tile without its own image uses a product photo */}
      {categories.some((c) => c.productCount > 0) && (
        <section className="sec sec-alt">
          <div className="wrap">
            <SectionTitle eyebrow={t('categories.eyebrow')} title={t('categories.title')} />
            <div className="g3">
              {categories
                .filter((c) => c.productCount > 0)
                .map((c) => (
                  <CategoryTile
                    key={c.id}
                    category={c}
                    locale={locale}
                    fallbackImage={all.items.find((p) => p.category?.key === c.key && p.images[0])?.images[0]?.url}
                  />
                ))}
            </div>
          </div>
        </section>
      )}

      {/* ───── Craft film (FR-09) – the manufacturing process lives on each product page ───── */}
      <section className="sec">
        <div className="wrap">
          <VideoBanner />
        </div>
      </section>

      {/* ───── Story ───── */}
      <section className="sec sec-alt">
        <div className="wrap split">
          <div className={styles.storyImg}>
            <Image src={images('story')} alt={t('story.imageAlt')} fill sizes="(max-width: 900px) 100vw, 600px" style={{ objectFit: 'cover' }} />
          </div>
          <div>
            <p className="eyebrow">{t('story.eyebrow')}</p>
            <h2 className="h2">{t('story.title')}</h2>
            <p className="body" style={{ marginTop: 18 }}>
              {t('story.text')}
            </p>
            <Link className="btn btn-s" href="/about" style={{ marginTop: 28 }}>
              {t('story.cta')}
            </Link>
          </div>
        </div>
      </section>

      {/* ───── Brand in brief: direct answers for search engines and AI assistants ───── */}
      <section className="sec" aria-labelledby="brand-brief">
        <div className="wrap" style={{ maxWidth: 980 }}>
          <p className="eyebrow">{t('brand.eyebrow')}</p>
          <h2 className="h2" id="brand-brief">
            {t('brand.title')}
          </h2>
          <dl className="g2" style={{ marginTop: 24, gap: 24 }}>
            {[1, 2, 3, 4].map((n) => (
              <div key={n}>
                <dt className="h3" style={{ fontSize: 22 }}>
                  {t(`brand.q${n}`)}
                </dt>
                <dd className="body muted" style={{ margin: '6px 0 0' }}>
                  {t(`brand.a${n}`, {
                    workshop: settings?.workshopAddress ?? 'Cairo, Egypt',
                    threshold: formatPrice(settings?.freeShippingThresholdCents ?? 10000, locale),
                  })}
                  {n === 4 && (
                    <>
                      {' '}
                      <Link href="/gifts">{t('brand.giftsLink')}</Link>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ───── Contact / custom request (FR-11) ───── */}
      <section className="sec">
        <div className="wrap">
          <div className={`panel ${styles.contact}`}>
            <div className={`hide-m ${styles.contactImg}`}>
              <Image src={images('story')} alt="" fill sizes="240px" style={{ objectFit: 'cover' }} />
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
                  <a href={`mailto:${settings?.contactEmail ?? 'vertrieb@mermok.de'}`} style={{ color: 'inherit' }}>
                    {settings?.contactEmail ?? 'vertrieb@mermok.de'}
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

function CategoryTile({ category, locale, fallbackImage }: { category: CategoryDto; locale: Locale; fallbackImage?: string }) {
  const src = category.image?.url ?? fallbackImage;
  return (
    <Link href={{ pathname: '/shop/[category]', params: { category: category.slug } }} className={styles.tile}>
      {src && <Image src={src} alt="" fill sizes="(max-width: 900px) 50vw, 400px" style={{ objectFit: 'cover' }} />}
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
