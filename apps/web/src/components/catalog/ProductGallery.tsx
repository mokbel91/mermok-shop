'use client';

import Image from 'next/image';
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { MediaDto } from '@mermok/shared';
import styles from './catalog.module.css';

/** PDP gallery (FR-16): 1:1 main image, thumbnails, zoom dialog, swipe + dots on mobile. */
export function ProductGallery({ images, name, badge }: { images: MediaDto[]; name: string; badge?: ReactNode }) {
  const t = useTranslations('product');
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const total = images.length;
  const current = images[index];

  useEffect(() => {
    if (zoom) dialog.current?.showModal();
    else dialog.current?.close();
  }, [zoom]);

  // the product name, not the media-library alt: shared photos carry another product's alt text
  const imgAlt = index === 0 ? name : `${name} – ${index + 1}`;
  const go = (d: number) => setIndex((i) => (i + d + total) % total);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} role="region" aria-label={t('gallery')}>
      <div
        className={styles.galleryMain}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null || total < 2) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          const rtl = document.documentElement.dir === 'rtl';
          if (Math.abs(dx) > 40) go((dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
          touchX.current = null;
        }}
      >
        {current && (
          <Image src={current.url} alt={imgAlt} fill priority sizes="(max-width: 900px) 100vw, 600px" style={{ objectFit: 'cover' }} />
        )}
        {badge && <span style={{ position: 'absolute', top: 20, insetInlineStart: 20 }}>{badge}</span>}
        {current && (
          <button className="ib ibb" type="button" aria-label={t('zoom')} onClick={() => setZoom(true)} style={{ position: 'absolute', bottom: 20, insetInlineEnd: 20 }}>
            <ZoomIn size={20} strokeWidth={1.5} aria-hidden />
          </button>
        )}
      </div>

      {total > 1 && (
        <>
          <div className={`hide-m ${styles.thumbs}`}>
            <button className="ib ibb" type="button" aria-label={t('previousImage')} onClick={() => go(-1)}>
              <ChevronLeft size={20} strokeWidth={1.5} className="flip" aria-hidden />
            </button>
            {images.map((img, i) => (
              <button
                key={img.id + i}
                type="button"
                className={styles.thumb}
                aria-label={t('showImage', { index: i + 1, total })}
                aria-current={i === index}
                data-on={i === index || undefined}
                onClick={() => setIndex(i)}
              >
                <Image src={img.url} alt="" fill sizes="96px" style={{ objectFit: 'cover' }} />
              </button>
            ))}
            <button className="ib ibb" type="button" aria-label={t('nextImage')} onClick={() => go(1)}>
              <ChevronRight size={20} strokeWidth={1.5} className="flip" aria-hidden />
            </button>
          </div>
          <div className="dots show-m" style={{ justifyContent: 'center' }}>
            {images.map((img, i) => (
              <button key={img.id + i} type="button" className={i === index ? 'on' : undefined} aria-label={t('showImage', { index: i + 1, total })} aria-current={i === index} onClick={() => setIndex(i)} />
            ))}
          </div>
        </>
      )}

      <dialog ref={dialog} onClose={() => setZoom(false)} aria-label={name} className={styles.zoomDialog}>
        {zoom && current && (
          <div style={{ position: 'relative', width: 'min(90vw, 90vh)', aspectRatio: '1 / 1' }}>
            <Image src={current.url} alt={imgAlt} fill sizes="90vw" style={{ objectFit: 'contain' }} />
            <button className="ib ibb" type="button" aria-label={t('closeZoom')} onClick={() => setZoom(false)} style={{ position: 'absolute', top: 12, insetInlineEnd: 12 }}>
              <X size={20} strokeWidth={1.5} aria-hidden />
            </button>
            {total > 1 && (
              <>
                <button className="ib ibb" type="button" aria-label={t('previousImage')} onClick={() => go(-1)} style={{ position: 'absolute', top: '50%', insetInlineStart: 12 }}>
                  <ChevronLeft size={20} strokeWidth={1.5} className="flip" aria-hidden />
                </button>
                <button className="ib ibb" type="button" aria-label={t('nextImage')} onClick={() => go(1)} style={{ position: 'absolute', top: '50%', insetInlineEnd: 12 }}>
                  <ChevronRight size={20} strokeWidth={1.5} className="flip" aria-hidden />
                </button>
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
