'use client';

import Image from 'next/image';
import { Play, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

/**
 * Craftsmanship film teaser (FR-09, FR-21). Opens the film in a dialog;
 * the video only loads after a click (no third-party request before consent).
 */
export function VideoBanner({
  videoUrl,
  height,
  headingLevel = 'h2',
}: {
  videoUrl?: string | null;
  height?: number;
  headingLevel?: 'h2' | 'h3';
}) {
  const t = useTranslations('common.video');
  const images = useTranslations('images');
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const H = headingLevel;
  // the site owner can upload a video file instead of a picture for this banner (admin: Texts & images)
  const banner = images('video');
  const bannerIsVideo = /\.(mp4|webm|mov)(\?|$)/i.test(banner);
  const filmUrl = videoUrl || (bannerIsVideo ? banner : null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <>
      <div className="vb" style={height ? { height } : undefined}>
        {bannerIsVideo ? (
          <video src={banner} autoPlay muted loop playsInline aria-label={t('imageAlt')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '70% 40%' }} />
        ) : (
          <Image
            src={banner}
            alt={t('imageAlt')}
            fill
            sizes="(max-width: 1240px) 100vw, 1240px"
            style={{ objectFit: 'cover', objectPosition: '70% 40%' }}
          />
        )}
        <div className="vb-shade" />
        <div className="vb-t">
          <p className="eyebrow" style={{ color: 'var(--color-copper-300)' }}>
            {t('eyebrow')}
          </p>
          <H className="h2" style={{ color: 'var(--color-cream-50)' }}>
            {t('title')}
          </H>
          <p style={{ fontSize: 16, lineHeight: '26px', color: 'var(--color-cream-200)', margin: '14px 0 0' }}>
            {t('text')}
          </p>
        </div>
        <button className="ib vb-play" type="button" aria-label={t('play')} onClick={() => setOpen(true)}>
          {/* the play icon is never mirrored */}
          <Play size={30} strokeWidth={1.5} fill="currentColor" aria-hidden />
        </button>
      </div>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-label={t('title')}
        style={{ border: 0, padding: 0, borderRadius: 24, background: 'var(--color-ink-900)', width: 'min(960px, 92vw)' }}
      >
        <div style={{ position: 'relative', aspectRatio: '16 / 9', display: 'grid', placeItems: 'center' }}>
          {open && filmUrl ? (
            <video src={filmUrl} controls autoPlay playsInline style={{ width: '100%', height: '100%' }} />
          ) : (
            <p style={{ color: 'var(--color-cream-50)' }}>{t('unavailable')}</p>
          )}
          <button
            type="button"
            className="ib"
            aria-label={t('close')}
            onClick={() => setOpen(false)}
            style={{ position: 'absolute', top: 12, insetInlineEnd: 12, background: 'var(--color-cream-50)' }}
          >
            <X size={20} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
      </dialog>
    </>
  );
}
