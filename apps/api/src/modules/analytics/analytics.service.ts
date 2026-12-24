import { Injectable, Logger } from '@nestjs/common';
import type { IncomingHttpHeaders } from 'node:http';
import { PrismaService } from '../../prisma/prisma.service';

export type AnalyticsEventType = 'view' | 'click' | 'cart';

/** crawlers, link previews, monitoring and headless browsers are not visitors */
const BOT = /bot|crawl|spider|slurp|preview|fetch|monitor|uptime|lighthouse|pagespeed|headless|phantom|puppeteer|playwright|selenium|curl|wget|python|httpclient|okhttp|java\/|go-http|facebookexternalhit|whatsapp|telegram|discord|slack/i;

const FIELD: Record<AnalyticsEventType, 'views' | 'clicks' | 'addToCart'> = { view: 'views', click: 'clicks', cart: 'addToCart' };

export interface ProductDemandRow {
  productId: string;
  sku: string;
  name: string;
  status: string;
  views: number;
  clicks: number;
  addToCart: number;
  /** add to cart per view, in percent */
  cartRate: number | null;
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Whether this request may be counted: no bots, and "Do Not Track" / "Global Privacy Control" are respected. */
  static countable(headers: IncomingHttpHeaders): boolean {
    const ua = String(headers['user-agent'] ?? '');
    if (!ua || BOT.test(ua)) return false;
    if (headers.dnt === '1' || headers['sec-gpc'] === '1') return false;
    return true;
  }

  async record(type: AnalyticsEventType, productId: string, headers: IncomingHttpHeaders) {
    if (!AnalyticsService.countable(headers)) return;
    const exists = await this.prisma.product.count({ where: { id: productId, status: 'PUBLISHED' } });
    if (!exists) return;
    const day = new Date(new Date().toISOString().slice(0, 10)); // UTC day
    const field = FIELD[type];
    try {
      await this.prisma.analyticsDaily.upsert({
        where: { day_productId: { day, productId } },
        create: { day, productId, [field]: 1 },
        update: { [field]: { increment: 1 } },
      });
    } catch (e) {
      // two first events of the day at the same moment: the second insert loses the race, count it again as update
      await this.prisma.analyticsDaily
        .update({ where: { day_productId: { day, productId } }, data: { [field]: { increment: 1 } } })
        .catch(() => this.logger.warn(`analytics: event not counted (${(e as Error).message})`));
    }
  }

  /** Products ranked by demand over the last `days` days (newest data included). */
  async ranking(days: number): Promise<{ days: number; from: string; rows: ProductDemandRow[] }> {
    const from = new Date(new Date().toISOString().slice(0, 10));
    from.setUTCDate(from.getUTCDate() - (days - 1));
    const sums = await this.prisma.analyticsDaily.groupBy({
      by: ['productId'],
      where: { day: { gte: from } },
      _sum: { views: true, clicks: true, addToCart: true },
    });
    const products = await this.prisma.product.findMany({
      where: { id: { in: sums.map((s) => s.productId) } },
      select: { id: true, sku: true, status: true, translations: { where: { locale: 'de' }, select: { name: true } } },
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    const rows = sums
      .map((s): ProductDemandRow => {
        const p = byId.get(s.productId);
        const views = s._sum.views ?? 0;
        const addToCart = s._sum.addToCart ?? 0;
        return {
          productId: s.productId,
          sku: p?.sku ?? '',
          name: p?.translations[0]?.name ?? p?.sku ?? s.productId,
          status: p?.status ?? '',
          views,
          clicks: s._sum.clicks ?? 0,
          addToCart,
          cartRate: views ? Math.round((addToCart / views) * 1000) / 10 : null,
        };
      })
      .sort((a, b) => b.addToCart - a.addToCart || b.views - a.views || b.clicks - a.clicks);
    return { days, from: from.toISOString().slice(0, 10), rows };
  }
}
