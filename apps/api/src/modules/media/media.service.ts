import { BadRequestException, Injectable } from '@nestjs/common';
import type { Media, MediaTranslation } from '@prisma/client';
import type { Locale, MediaDto } from '@mermok/shared';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { PrismaService } from '../../prisma/prisma.service';
import { pickTranslation } from '../../common/i18n/translate';
import { StorageService } from './storage.service';

const WIDTHS = [480, 960, 1600];
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

export type MediaWithTr = Media & { translations?: MediaTranslation[] };

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  toDto(m: MediaWithTr, locale: Locale): MediaDto {
    return {
      id: m.id,
      url: this.storage.publicUrl(m.key),
      width: m.width,
      height: m.height,
      alt: pickTranslation(m.translations, locale)?.alt ?? '',
    };
  }

  toAdmin(m: MediaWithTr) {
    const sizes = (m.sizes ?? {}) as Record<string, string>;
    return {
      id: m.id,
      key: m.key,
      url: this.storage.publicUrl(m.key),
      width: m.width,
      height: m.height,
      mime: m.mime,
      focalX: m.focalX,
      focalY: m.focalY,
      sizes: Object.fromEntries(Object.entries(sizes).map(([w, k]) => [w, this.storage.publicUrl(k)])),
      alt: Object.fromEntries((m.translations ?? []).map((t) => [t.locale, t.alt])),
      createdAt: m.createdAt,
    };
  }

  async upload(file: Express.Multer.File, alt: Partial<Record<Locale, string>>) {
    if (!file || !ALLOWED.includes(file.mimetype)) throw new BadRequestException('Unsupported image type');
    const id = randomUUID();
    const img = sharp(file.buffer).rotate();
    const meta = await img.metadata();
    const mainBuf = await img.clone().resize({ width: 2000, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const mainMeta = await sharp(mainBuf).metadata();
    const key = `products/${id}.webp`;
    await this.storage.put(key, mainBuf, 'image/webp');
    const sizes: Record<string, string> = {};
    for (const w of WIDTHS) {
      if ((meta.width ?? 0) <= w) continue;
      const buf = await img.clone().resize({ width: w }).webp({ quality: 80 }).toBuffer();
      const k = `products/${id}-${w}.webp`;
      await this.storage.put(k, buf, 'image/webp');
      sizes[String(w)] = k;
    }
    const media = await this.prisma.media.create({
      data: {
        key,
        mime: 'image/webp',
        width: mainMeta.width ?? meta.width ?? 0,
        height: mainMeta.height ?? meta.height ?? 0,
        sizes,
        translations: {
          create: Object.entries(alt)
            .filter(([, v]) => v)
            .map(([locale, v]) => ({ locale, alt: v as string })),
        },
      },
      include: { translations: true },
    });
    return this.toAdmin(media);
  }

  async updateMeta(id: string, body: { alt?: Partial<Record<Locale, string>>; focalX?: number; focalY?: number }) {
    await this.prisma.media.update({
      where: { id },
      data: { focalX: body.focalX, focalY: body.focalY },
    });
    for (const [locale, alt] of Object.entries(body.alt ?? {})) {
      await this.prisma.mediaTranslation.upsert({
        where: { mediaId_locale: { mediaId: id, locale } },
        update: { alt: alt ?? '' },
        create: { mediaId: id, locale, alt: alt ?? '' },
      });
    }
    return this.toAdmin(
      await this.prisma.media.findUniqueOrThrow({ where: { id }, include: { translations: true } }),
    );
  }

  async remove(id: string) {
    const m = await this.prisma.media.findUniqueOrThrow({ where: { id } });
    await this.prisma.media.delete({ where: { id } });
    if (!m.key.startsWith('seed/')) {
      await this.storage.remove(m.key);
      for (const k of Object.values((m.sizes ?? {}) as Record<string, string>)) await this.storage.remove(k);
    }
  }
}
