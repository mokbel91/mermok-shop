import { Injectable } from '@nestjs/common';
import type { SiteSettingsDto } from '@mermok/shared';
import { PrismaService } from '../../prisma/prisma.service';

export interface AllSettings extends SiteSettingsDto {
  bankDetails: string;
}

const DEFAULTS: AllSettings = {
  freeShippingThresholdCents: 10000,
  shippingStandardCents: 490,
  shippingExpressCents: 1290,
  giftWrapCents: 490,
  vatRate: 0.19,
  contactEmail: 'vertrieb@mermok.de',
  contactPhone: '',
  workshopAddress: 'Cairo, Egypt',
  announcement: '',
  legalEntity: '',
  bankDetails: '',
};

/** Key/value settings with a short in-memory cache. */
@Injectable()
export class SettingsService {
  private cache?: { at: number; value: AllSettings };

  constructor(private readonly prisma: PrismaService) {}

  async all(): Promise<AllSettings> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.value;
    const rows = await this.prisma.setting.findMany();
    const value = { ...DEFAULTS } as Record<string, unknown>;
    for (const r of rows) value[r.key] = r.value;
    this.cache = { at: Date.now(), value: value as unknown as AllSettings };
    return this.cache.value;
  }

  async public(): Promise<SiteSettingsDto> {
    const { bankDetails: _omit, ...rest } = await this.all();
    return rest;
  }

  async update(patch: Partial<AllSettings>) {
    for (const [key, value] of Object.entries(patch)) {
      if (!(key in DEFAULTS) || value === undefined) continue;
      await this.prisma.setting.upsert({
        where: { key },
        update: { value: value as never },
        create: { key, value: value as never },
      });
    }
    this.cache = undefined;
    return this.all();
  }
}
