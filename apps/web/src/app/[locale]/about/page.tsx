import Image from 'next/image';
import type { Metadata } from 'next';
import { ArrowRight, Hand, ShieldCheck, Sparkles } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import clsx from 'clsx';
import type { Locale } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { pageMetadata } from '@/lib/seo';
import { SectionTitle } from '@/components/ui/SectionTitle';
import styles from '@/components/content/content.module.css';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'content.about' });
  return pageMetadata({ locale, pathname: '/about', title: t('metaTitle'), description: t('metaDescription') });
}

/** About page (FR-39): story, values, workshop, numbers. */
export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'content.about' });
  const images = await getTranslations({ locale, namespace: 'images' });

  const values = [
    { key: 'hand', icon: Hand },
    { key: 'material', icon: ShieldCheck },
    { key: 'last', icon: Sparkles },
  ] as const;

  return (
    <>
      <section className="wrap" style={{ paddingTop: 48, paddingBottom: 24 }}>
        <div className="split">
          <div>
            <p className="eyebrow">{t('eyebrow')}</p>
            <h1 className="hero-h">{t('title')}</h1>
            <p className="body" style={{ fontSize: 18, lineHeight: '28px', marginTop: 20, maxWidth: 520 }}>
              {t('lead')}
            </p>
          </div>
          <div className={styles.roundImg}>
            <Image src={images('hero')} alt={t('heroAlt')} fill priority sizes="(max-width: 900px) 100vw, 600px" style={{ objectFit: 'cover' }} />
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <SectionTitle eyebrow={t('valuesEyebrow')} title={t('valuesTitle')} />
          <div className="g3">
            {values.map(({ key, icon: Icon }) => (
              <div key={key} className={clsx('panel', styles.valueCard)}>
                <span className="tr">
                  <span className="ic">
                    <Icon size={22} strokeWidth={1.5} aria-hidden />
                  </span>
                </span>
                <h3 className="h3" style={{ marginTop: 18 }}>
                  {t(`values.${key}.title`)}
                </h3>
                <p className="body" style={{ marginTop: 10 }}>
                  {t(`values.${key}.text`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sec sec-alt">
        <div className="wrap split">
          <div className={styles.roundImg}>
            <Image src={images('step2')} alt={t('storyAlt')} fill sizes="(max-width: 900px) 100vw, 600px" style={{ objectFit: 'cover' }} />
          </div>
          <div>
            <p className="eyebrow">{t('storyEyebrow')}</p>
            <h2 className="h2">{t('storyTitle')}</h2>
            <p className="body" style={{ marginTop: 18 }}>
              {t('storyP1')}
            </p>
            <p className="body" style={{ marginTop: 14 }}>
              {t('storyP2')}
            </p>
            <dl className={styles.numbers}>
              {[
                [t('numbers.yearsValue'), t('numbers.years')],
                [t('numbers.artisansValue'), t('numbers.artisans')],
                [t('numbers.copperValue'), t('numbers.copper')],
              ].map(([n, label]) => (
                <div key={label} style={{ display: 'flex', flexDirection: 'column-reverse' }}>
                  <dt className="cap">{label}</dt>
                  <dd>{n}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <SectionTitle eyebrow={t('workshopEyebrow')} title={t('workshopTitle')} />
          <div className={styles.gallery}>
            {[images('step1'), images('step3'), images('video')].map((src, i) => (
              <div key={i} className={styles.galleryImg}>
                <Image src={src} alt={t(`workshopAlt${i + 1}` as 'workshopAlt1')} fill sizes="(max-width: 900px) 100vw, 400px" style={{ objectFit: 'cover' }} />
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 40 }}>
            <Link className="btn btn-p" href="/shop">
              {t('explore')} <ArrowRight size={18} strokeWidth={1.5} className="flip" aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
