import { Controller, Get, Header, Query } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { LOCALES, toLocale } from '@mermok/shared';
import type { Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { CatalogService } from '../catalog/catalog.service';
import { SettingsService } from '../content/settings.service';

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Public pages whose slugs live in the CMS (legal & content). */
const SITEMAP_PAGES = ['impressum', 'datenschutz', 'agb', 'widerrufsbelehrung', 'versand', 'barrierefreiheit', 'pflege'];

@ApiTags('seo')
@Controller()
export class SeoController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
    private readonly settings: SettingsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Data for the storefront's per-locale sitemaps: slugs per locale + lastModified. */
  @Get('seo/sitemap')
  async sitemap() {
    const [products, categories, pages] = await Promise.all([
      this.prisma.product.findMany({
        where: { status: 'PUBLISHED' },
        select: { id: true, updatedAt: true, translations: { select: { locale: true, slug: true } } },
      }),
      this.prisma.category.findMany({
        select: { key: true, updatedAt: true, translations: { select: { locale: true, slug: true } } },
      }),
      this.prisma.page.findMany({
        where: { key: { in: SITEMAP_PAGES } },
        select: { key: true, updatedAt: true, translations: { select: { locale: true, slug: true } } },
      }),
    ]);
    const map = (rows: Array<{ updatedAt: Date; translations: Array<{ locale: string; slug: string }> }>) =>
      rows.map((r) => ({
        lastModified: r.updatedAt.toISOString(),
        slugs: Object.fromEntries(r.translations.map((t) => [t.locale, t.slug])),
      }));
    return { products: map(products), categories: map(categories), pages: map(pages) };
  }

  /** Google Merchant Center product feed (free listings), one per locale. */
  @Get('feeds/google.xml')
  @Header('content-type', 'application/xml; charset=utf-8')
  async googleFeed(@Query('locale') rawLocale?: string) {
    const locale = toLocale(rawLocale);
    const site = this.config.get('WEB_URL', { infer: true }).replace(/\/$/, '');
    const s = await this.settings.all();
    const { items } = await this.catalog.list(locale, { pageSize: 48, sort: 'featured' });
    const entries = items
      .map((p) => {
        const link = `${site}/${locale}/p/${encodeURIComponent(p.slug)}`;
        const ship = p.priceCents >= s.freeShippingThresholdCents ? 0 : s.shippingStandardCents;
        return `<item>
<g:id>${esc(p.sku)}</g:id>
<title>${esc(p.name)}</title>
<description>${esc(p.subtitle ?? p.name)}</description>
<link>${esc(link)}</link>
${p.images[0] ? `<g:image_link>${esc(p.images[0].url)}</g:image_link>` : ''}
${p.images.slice(1, 5).map((i) => `<g:additional_image_link>${esc(i.url)}</g:additional_image_link>`).join('')}
<g:availability>${p.stock > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>
<g:price>${(p.priceCents / 100).toFixed(2)} EUR</g:price>
<g:brand>Mermok</g:brand>
<g:condition>new</g:condition>
<g:identifier_exists>no</g:identifier_exists>
<g:material>${esc(p.material)}</g:material>
${p.category ? `<g:product_type>${esc(p.category.name)}</g:product_type>` : ''}
<g:shipping><g:country>DE</g:country><g:service>DHL Standard</g:service><g:price>${(ship / 100).toFixed(2)} EUR</g:price></g:shipping>
</item>`;
      })
      .join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Mermok (${locale.toUpperCase()})</title>
<link>${esc(site)}/${locale}</link>
<description>Oriental décor &amp; handcrafts from Egypt</description>
${entries}
</channel>
</rss>`;
  }

  @Get('seo/locales')
  locales() {
    return LOCALES;
  }
}
