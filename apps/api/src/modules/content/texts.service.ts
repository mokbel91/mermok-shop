import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOCALES, type Locale } from '@mermok/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { RevalidateService } from '../seo/revalidate.service';

type Flat = Record<string, string>;
export type TextBundle = Record<Locale, Flat>;
export interface TextItem {
  locale: Locale;
  key: string;
  value: string;
}

const IMAGE_PREFIX = 'images.';
/** Invisible marker: the storefront hides every element whose only content is this character. */
export const HIDDEN_MARK = '\u2063';

function messagesDir(): string | null {
  const candidates = [
    process.env.MESSAGES_DIR,
    join(process.cwd(), 'messages'),
    join(process.cwd(), '../web/messages'),
    join(process.cwd(), 'apps/web/messages'),
  ].filter((d): d is string => Boolean(d));
  return candidates.find((d) => existsSync(join(d, 'en'))) ?? null;
}

function flatten(node: unknown, prefix: string, out: Flat) {
  if (typeof node === 'string') {
    out[prefix] = node;
  } else if (node && typeof node === 'object' && !Array.isArray(node)) {
    for (const [k, v] of Object.entries(node)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  }
}

const argsOf = (s: string) => new Set([...s.matchAll(/\{\s*([A-Za-z_]\w*)\s*[,}]/g)].map((m) => m[1]));
const tagsOf = (s: string) => new Set([...s.matchAll(/<\/?([A-Za-z]\w*)\s*\/?>/g)].map((m) => m[1]));
const count = (s: string, ch: string) => s.split(ch).length - 1;

const emptyBundle = (): TextBundle => ({ de: {}, en: {}, ar: {} });

/**
 * Editable storefront texts and images. The defaults live in apps/web/messages/*.json (shipped
 * with the API image); editors' replacements are rows in TextOverride and win over the defaults.
 * Removing a row restores the original text, so nothing is ever lost.
 */
@Injectable()
export class TextsService {
  private readonly logger = new Logger(TextsService.name);
  private cached?: TextBundle;

  constructor(
    private readonly prisma: PrismaService,
    private readonly revalidate: RevalidateService,
  ) {}

  private catalog(): TextBundle {
    if (this.cached) return this.cached;
    const out = emptyBundle();
    const dir = messagesDir();
    if (!dir) {
      this.logger.warn('messages directory not found – the text editor has nothing to list');
      return (this.cached = out);
    }
    for (const locale of LOCALES) {
      const ldir = join(dir, locale);
      if (!existsSync(ldir)) continue;
      for (const file of readdirSync(ldir).filter((f) => f.endsWith('.json'))) {
        try {
          flatten(JSON.parse(readFileSync(join(ldir, file), 'utf8')), file.slice(0, -'.json'.length), out[locale]);
        } catch (e) {
          this.logger.warn(`Could not read ${locale}/${file}: ${(e as Error).message}`);
        }
      }
    }
    return (this.cached = out);
  }

  async publicOverrides(locale: Locale): Promise<Flat> {
    const rows = await this.prisma.textOverride.findMany({ where: { locale } });
    return Object.fromEntries(rows.map((r) => [r.key, r.hidden ? HIDDEN_MARK : r.value]));
  }

  async adminAll() {
    const rows = await this.prisma.textOverride.findMany();
    const overrides = emptyBundle();
    for (const r of rows) {
      if ((LOCALES as readonly string[]).includes(r.locale)) overrides[r.locale as Locale][r.key] = r.value;
    }
    const hidden = [...new Set(rows.filter((r) => r.hidden).map((r) => r.key))];
    return { defaults: this.catalog(), overrides, hidden };
  }

  private validate(item: TextItem) {
    const cat = this.catalog();
    const base = cat[item.locale][item.key] ?? cat.en[item.key];
    if (base === undefined) throw new BadRequestException(`Unknown text: ${item.key}`);
    if (item.key.startsWith(IMAGE_PREFIX)) {
      if (!/^(https?:\/\/|\/)\S+$/.test(item.value)) throw new BadRequestException('Use an uploaded image');
      return;
    }
    if (!item.value.trim()) throw new BadRequestException('A text cannot be empty (use “Reset” to go back to the original)');
    if (count(item.value, '{') !== count(item.value, '}')) throw new BadRequestException('Unbalanced { } – keep placeholders exactly as in the original');
    const okArgs = argsOf(base);
    for (const a of argsOf(item.value)) {
      if (!okArgs.has(a)) throw new BadRequestException(`{${a}} is not allowed in this text. Allowed: ${[...okArgs].map((x) => `{${x}}`).join(', ') || 'none'}`);
    }
    const okTags = tagsOf(base);
    for (const t of tagsOf(item.value)) {
      if (!okTags.has(t)) throw new BadRequestException(`<${t}> is not allowed in this text`);
    }
  }

  async save(items: TextItem[]) {
    for (const i of items) this.validate(i);
    // a text that is currently hidden stays hidden (in every language) while it is being edited
    const hiddenKeys = new Set(
      (await this.prisma.textOverride.findMany({ where: { key: { in: items.map((i) => i.key) }, hidden: true }, select: { key: true } })).map((r) => r.key),
    );
    await this.prisma.$transaction(
      items.map((i) =>
        this.prisma.textOverride.upsert({
          where: { locale_key: { locale: i.locale, key: i.key } },
          update: { value: i.value },
          create: { locale: i.locale, key: i.key, value: i.value, hidden: hiddenKeys.has(i.key) },
        }),
      ),
    );
    this.revalidate.trigger(['texts']);
    return { ok: true, saved: items.length };
  }

  async reset(key: string, locale?: Locale) {
    if (!key || key.length < 3) throw new BadRequestException('key is required');
    const { count: removed } = await this.prisma.textOverride.deleteMany({ where: { key, ...(locale ? { locale } : {}) } });
    this.revalidate.trigger(['texts']);
    return { ok: true, removed };
  }

  /**
   * Show or hide a text on the website (all languages at once). The text itself is kept, so showing it
   * again brings back exactly what was written before.
   */
  async setHidden(key: string, hidden: boolean) {
    const cat = this.catalog();
    if (cat.en[key] === undefined && cat.de[key] === undefined && cat.ar[key] === undefined) throw new BadRequestException(`Unknown text: ${key}`);
    if (key.startsWith(IMAGE_PREFIX)) throw new BadRequestException('Images cannot be hidden');
    if (hidden) {
      await this.prisma.$transaction(
        LOCALES.map((locale) =>
          this.prisma.textOverride.upsert({
            where: { locale_key: { locale, key } },
            update: { hidden: true },
            create: { locale, key, value: cat[locale][key] ?? cat.en[key] ?? '', hidden: true },
          }),
        ),
      );
    } else {
      await this.prisma.textOverride.updateMany({ where: { key }, data: { hidden: false } });
      // rows that only existed to hide the original text are no longer needed
      for (const locale of LOCALES) {
        await this.prisma.textOverride.deleteMany({ where: { key, locale, value: cat[locale][key] ?? cat.en[key] ?? '' } });
      }
    }
    this.revalidate.trigger(['texts']);
    return { ok: true };
  }
}
