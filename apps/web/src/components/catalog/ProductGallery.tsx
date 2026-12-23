'use client';

import Image from 'next/image';
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { MediaDto } from '@mermok/shared';
import styles from './catalog.module.css';

/**
 * PDP gallery (FR-16): 4:5 main image shown whole (no cropping), thumbnails, swipe + dots on mobile.
 * Clicking/tapping the main image opens it alone in a full-screen viewer
 * (close button, backdrop click, Escape; arrows/swipe when there are several images; native pinch zoom).
 */
export function ProductGallery({ images, name, badge }: { images: MediaDto[]; name: string; badge?: ReactNode }) {
  const t = useTranslations('product');
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);
  const zoomTouchX = useRef<number | null>(null);
  const total = images.length;
  const current = images[index];

  // the product name, not the media-library alt: shared photos carry another product's alt text
  const imgAlt = index === 0 ? name : `${name} – ${index + 1}`;
  const go = useCallback((d: number) => setIndex((i) => (i + d + total) % total), [total]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (zoom) {
      if (!d.open) d.showModal();
      // keep the page behind the viewer still; restored on close
      document.documentElement.style.overflow = 'hidden';
    } else if (d.open) {
      d.close();
    }
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [zoom]);

  const closeZoom = () => {
    setZoom(false);
    opener.current?.focus({ preventScroll: true });
  };

  const rtl = () => document.documentElement.dir === 'rtl';
  const swipe = (start: number | null, end: number) => {
    if (start === null || total < 2) return;
    const dx = end - start;
    if (Math.abs(dx) > 40) go((dx < 0 ? 1 : -1) * (rtl() ? -1 : 1));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} role="region" aria-label={t('gallery')}>
      <div
        className={styles.galleryMain}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          swipe(touchX.current, e.changedTouches[0].clientX);
          touchX.current = null;
        }}
      >
        {current && (
          <button ref={opener} type="button" className={styles.galleryOpen} aria-label={`${t('zoom')}: ${imgAlt}`} onClick={() => setZoom(true)}>
            <Image src={current.url} alt={imgAlt} fill priority sizes="(max-width: 900px) 100vw, 600px" className={styles.galleryImg} />
            <span className={`ib ibb ${styles.galleryHint}`} aria-hidden>
              <ZoomIn size={20} strokeWidth={1.5} />
            </span>
          </button>
        )}
        {badge && <span style={{ position: 'absolute', top: 20, insetInlineStart: 20, pointerEvents: 'none' }}>{badge}</span>}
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
                <Image src={img.url} alt="" fill sizes="96px" className={styles.thumbImg} />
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

      <dialog
        ref={dialog}
        aria-label={name}
        className={styles.zoomDialog}
        onCancel={(e) => {
          e.preventDefault();
          closeZoom();
        }}
        onKeyDown={(e) => {
          if (total < 2) return;
          if (e.key === 'ArrowRight') go(rtl() ? -1 : 1);
          if (e.key === 'ArrowLeft') go(rtl() ? 1 : -1);
        }}
      >
        {zoom && current && (
          <div
            className={styles.zoomStage}
            // a click on the empty area around the picture closes the viewer
            onClick={(e) => e.target === e.currentTarget && closeZoom()}
            onTouchStart={(e) => (zoomTouchX.current = e.touches.length === 1 ? e.touches[0].clientX : null)}
            onTouchEnd={(e) => {
              swipe(zoomTouchX.current, e.changedTouches[0].clientX);
              zoomTouchX.current = null;
            }}
          >
            <Image
              src={current.url}
              alt={imgAlt}
              width={current.width || 1600}
              height={current.height || 2000}
              sizes="100vw"
              className={styles.zoomImg}
            />
            <button className={`ib ibb ${styles.zoomClose}`} type="button" aria-label={t('closeZoom')} onClick={closeZoom}>
              <X size={22} strokeWidth={1.5} aria-hidden />
            </button>
            {total > 1 && (
              <>
                <button className={`ib ibb ${styles.zoomPrev}`} type="button" aria-label={t('previousImage')} onClick={() => go(-1)}>
                  <ChevronLeft size={20} strokeWidth={1.5} className="flip" aria-hidden />
                </button>
                <button className={`ib ibb ${styles.zoomNext}`} type="button" aria-label={t('nextImage')} onClick={() => go(1)}>
                  <ChevronRight size={20} strokeWidth={1.5} className="flip" aria-hidden />
                </button>
                <p className={styles.zoomCount} aria-live="polite">
                  {index + 1} / {total}
                </p>
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
