'use client';

import Image from 'next/image';
import { Play, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

/**
 * Craftsmanship film teaser (FR-09, FR-21). The banner shows a still (poster / first frame) with a
 * play button – no autoplay, no loop, only metadata is preloaded (mobile data). The film plays with
 * sound and controls in a dialog after the click, and stops when the dialog closes.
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
  const player = useRef<HTMLVideoElement>(null);
  const H = headingLevel;
  // the site owner can upload a video file instead of a picture for this banner (admin: Texts & images)
  const banner = images('video');
  const bannerIsVideo = /\.(mp4|webm|mov)(\?|$)/i.test(banner);
  const filmUrl = videoUrl || (bannerIsVideo ? banner : null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else {
      // stop playback (and the download) as soon as the dialog closes
      const v = player.current;
      if (v) {
        v.pause();
        v.currentTime = 0;
      }
      dialog.current?.close();
    }
  }, [open]);

  return (
    <>
      <div className="vb" style={height ? { height } : undefined}>
        {bannerIsVideo ? (
          // still frame only: "#t=0.1" makes mobile browsers paint the first frame; nothing plays here
          <video
            src={`${banner}#t=0.1`}
            preload="metadata"
            muted
            playsInline
            tabIndex={-1}
            aria-label={t('imageAlt')}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '70% 40%', pointerEvents: 'none' }}
          />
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
        // click on the dark area around the player closes it
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        aria-label={t('title')}
        // centred (the CSS reset removes the browser's own margin: auto) and sized by width AND height,
        // so the whole player incl. its controls fits on a wide but short desktop window
        style={{ margin: 'auto', border: 0, padding: 0, borderRadius: 24, background: 'var(--color-ink-900)', width: 'min(960px, 92vw, calc(86vh * 16 / 9))', maxHeight: '92vh', overflow: 'hidden' }}
      >
        <div style={{ position: 'relative', aspectRatio: '16 / 9', display: 'grid', placeItems: 'center' }}>
          {open && filmUrl ? (
            <video ref={player} src={filmUrl} controls autoPlay playsInline preload="metadata" style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#000', display: 'block' }} />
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
