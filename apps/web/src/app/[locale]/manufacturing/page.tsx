import Image from 'next/image';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import clsx from 'clsx';
import type { Locale } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { pageMetadata } from '@/lib/seo';
import { ProcessStrip } from '@/components/sections/ProcessStrip';
import { SectionTitle } from '@/components/ui/SectionTitle';
import styles from '@/components/content/content.module.css';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'content.manufacturing' });
  return pageMetadata({ locale, pathname: '/manufacturing', title: t('metaTitle'), description: t('metaDescription'), image: '/images/video.jpg' });
}

const STEPS = [
  { key: 's1', img: 'step1' },
  { key: 's2', img: 'step2' },
  { key: 's3', img: 'step3' },
  { key: 's4', img: 'step4' },
] as const;

/** Manufacturing page (FR-38): 4-step process detail, workshop gallery, artisan quotes – no film here (that lives on the homepage). */
export default async function ManufacturingPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'content.manufacturing' });
  const images = await getTranslations({ locale, namespace: 'images' });
  const stepImgs = new Set([images('step1'), images('step2'), images('step3'), images('step4')]);
  const workshop = [images('workshop1'), images('workshop2'), images('workshop3')].filter((src) => !stepImgs.has(src));

  const stats = [
    [t('stats.hours'), t('stats.hoursLabel')],
    [t('stats.hammers'), t('stats.hammersLabel')],
    [t('stats.purity'), t('stats.purityLabel')],
    [t('stats.signed'), t('stats.signedLabel')],
  ];

  return (
    <>
      <section className={styles.mfHero}>
        {/* own admin slot ("Fertigung: Titelbild"); framed low and centred so the working hands stay in view */}
        <Image src={images('manufacturingHero')} alt={t('heroAlt')} fill priority sizes="100vw" style={{ objectFit: 'cover', objectPosition: '50% 62%' }} />
        <div className={styles.mfShade} />
        <div className={clsx('wrap', styles.mfHeroIn)}>
          <p className="eyebrow" style={{ color: 'var(--color-copper-300)' }}>
            {t('eyebrow')}
          </p>
          <h1 className="hero-h" style={{ color: 'var(--color-cream-50)', maxWidth: 640 }}>
            {t('title')}
          </h1>
          <p className={styles.mfLead}>{t('lead')}</p>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div style={{ marginBottom: 72 }}>
            <ProcessStrip locale={locale} eyebrow={t('processEyebrow')} title={t('processTitle')} />
          </div>
          {STEPS.map((s, i) => (
            <div key={s.key} className={clsx('split', styles.stepRow, i % 2 === 1 && styles.stepEven)}>
              <div className={styles.stepImg}>
                <Image
                  src={images(s.img)}
                  alt={t(`steps.${s.key}.title`)}
                  fill
                  sizes="(max-width: 900px) 100vw, 600px"
                  // step 4 shows the finished piece: the whole vase (rim to base) stays visible
                  className={s.key === 's4' ? styles.stepImgWhole : undefined}
                  style={{ objectFit: s.key === 's4' ? 'contain' : 'cover' }}
                />
              </div>
              <div>
                <span className={styles.stepNum} aria-hidden>
                  0{i + 1}
                </span>
                <h2 className="h2" style={{ marginTop: 8 }}>
                  {t(`steps.${s.key}.title`)}
                </h2>
                <p className={clsx('body', styles.stepText)}>{t(`steps.${s.key}.text`)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.stats}>
        <dl className={clsx('wrap', styles.statsGrid)}>
          {stats.map(([n, label]) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column-reverse' }}>
              <dt className={styles.statLabel}>{label}</dt>
              <dd className={styles.statNum}>{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* the workshop gallery shows its own photos; while they are still the step photos it stays hidden (no repeated images) */}
      {workshop.length > 0 && (
        <section className="sec sec-alt">
          <div className="wrap">
            <SectionTitle eyebrow={t('galleryEyebrow')} title={t('galleryTitle')} />
            <div className={styles.gallery}>
              {workshop.map((src, i) => (
                <div key={i} className={styles.galleryImg}>
                  <Image src={src} alt={t(`galleryAlt${i + 1}` as 'galleryAlt1')} fill sizes="(max-width: 900px) 100vw, 400px" style={{ objectFit: 'cover' }} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="sec">
        <div className="wrap">
          <SectionTitle eyebrow={t('quotesEyebrow')} title={t('quotesTitle')} />
          <div className="g3">
            {(['q1', 'q2', 'q3'] as const).map((q) => (
              <figure key={q} className={clsx('panel', styles.quote)}>
                <blockquote className={styles.quoteText}>{t(`quotes.${q}.text`)}</blockquote>
                <figcaption className="sm">
                  <b style={{ color: 'var(--color-ink-900)' }}>{t(`quotes.${q}.author`)}</b>
                  <br />
                  <span className="muted">{t(`quotes.${q}.role`)}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="sec sec-alt">
        <div className="wrap split">
          <div>
            <p className="eyebrow">{t('customEyebrow')}</p>
            <h2 className="h2">{t('customTitle')}</h2>
            <p className="body" style={{ margin: '16px 0 28px', maxWidth: 480 }}>
              {t('customText')}
            </p>
            <Link className="btn btn-p" href={{ pathname: '/contact', query: { topic: 'CUSTOM' } }}>
              {t('customCta')} <ArrowRight size={18} strokeWidth={1.5} className="flip" aria-hidden />
            </Link>
          </div>
          <div className={styles.roundImg}>
            <Image src={images('manufacturingCustom')} alt={t('customAlt')} fill sizes="(max-width: 900px) 100vw, 600px" style={{ objectFit: 'cover' }} />
          </div>
        </div>
      </section>
    </>
  );
}
