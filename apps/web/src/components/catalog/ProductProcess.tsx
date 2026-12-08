import Image from 'next/image';
import clsx from 'clsx';
import type { ProcessStepDto } from '@mermok/shared';
import { SectionTitle } from '@/components/ui/SectionTitle';
import styles from './catalog.module.css';

/** Product-specific manufacturing process (admin: product → Manufacturing process). Only visible sections arrive here. */
export function ProductProcess({
  steps,
  eyebrow,
  title,
}: {
  steps: ProcessStepDto[];
  eyebrow: string;
  title: string;
}) {
  if (steps.length === 0) return null;
  return (
    <>
      <SectionTitle eyebrow={eyebrow} title={title} />
      <ol className={styles.process}>
        {steps.map((s, i) => {
          const hasMedia = !!(s.videoUrl || s.imageUrl);
          return (
            <li
              key={s.id}
              className={clsx(
                styles.processStep,
                !hasMedia && styles.processStepText,
                i % 2 === 1 && styles.processStepAlt,
              )}
            >
              {hasMedia && (
                <div className={styles.processMedia}>
                  {s.videoUrl ? (
                    <video
                      src={s.videoUrl}
                      poster={s.imageUrl ?? undefined}
                      controls
                      preload="metadata"
                      playsInline
                    />
                  ) : (
                    <Image
                      src={s.imageUrl as string}
                      alt={s.title}
                      fill
                      sizes="(max-width: 900px) 100vw, 600px"
                      style={{ objectFit: 'cover' }}
                    />
                  )}
                </div>
              )}
              <div className={styles.processText}>
                <span className="eyebrow">{String(i + 1).padStart(2, '0')}</span>
                {s.title && <h3 className="h3">{s.title}</h3>}
                {s.text && (
                  <p
                    className="body muted"
                    style={{ whiteSpace: 'pre-line', margin: 0 }}
                    dir="auto"
                  >
                    {s.text}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
