import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Fragment } from 'react';
import type { Locale } from '@mermok/shared';
import { SectionTitle } from '@/components/ui/SectionTitle';

/** The 4-step manufacturing strip (FR-09, FR-21, FR-38). */
export async function ProcessStrip({
  locale,
  eyebrow,
  title,
}: {
  locale: Locale;
  eyebrow?: string;
  title?: string;
}) {
  const t = await getTranslations({ locale, namespace: 'common.process' });
  const images = await getTranslations({ locale, namespace: 'images' });
  const steps = [
    { img: images('step1'), label: t('step1') },
    { img: images('step2'), label: t('step2') },
    { img: images('step3'), label: t('step3') },
    { img: images('step4'), label: t('step4') },
  ];
  return (
    <>
      <SectionTitle eyebrow={eyebrow ?? t('eyebrow')} title={title ?? t('title')} />
      <ol className="proc" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {steps.map((s, i) => (
          <Fragment key={s.label}>
            <li className="ps">
              <Image src={s.img} alt="" width={120} height={120} />
              {s.label}
            </li>
            {i < steps.length - 1 && (
              <li className="hide-m" aria-hidden style={{ marginTop: 50, color: 'var(--color-ink-700)' }}>
                <ArrowRight size={28} strokeWidth={1.5} className="flip" />
              </li>
            )}
          </Fragment>
        ))}
      </ol>
    </>
  );
}
