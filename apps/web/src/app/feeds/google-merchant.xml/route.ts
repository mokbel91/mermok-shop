import { getSettings } from '@/lib/api';
import { allProductDetails, plain } from '@/lib/catalog-export';
import { SITE_URL } from '@/lib/format';

// built per request from live shop data – a build-time copy (CI has no API) would be empty
export const dynamic = 'force-dynamic';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tag = (name: string, value: string | number | null | undefined) =>
  value === null || value === undefined || value === ''
    ? ''
    : `<${name}>${esc(String(value))}</${name}>`;
const eur = (cents: number) => `${(cents / 100).toFixed(2)} EUR`;

/**
 * Google Merchant Center product feed (RSS 2.0, German): https://mermok.de/feeds/google-merchant.xml
 * Same data as the product pages (price, availability, images) so feed and site never disagree.
 * Handmade pieces have no GTIN → identifier_exists=no.
 */
export async function GET() {
  const [settings, products] = await Promise.all([
    getSettings('de').catch(() => null),
    allProductDetails('de').catch(() => []),
  ]);
  const threshold = settings?.freeShippingThresholdCents ?? 10000;
  const standard = settings?.shippingStandardCents ?? 490;

  const items = products.map((p) => {
    const link = `${SITE_URL}/de/p/${p.slug}`;
    const [main, ...more] = p.images;
    const description = plain(p.description || p.subtitle || p.name).slice(0, 5000);
    return [
      '<item>',
      tag('g:id', p.sku),
      tag('g:title', p.name.slice(0, 150)),
      tag('g:description', description),
      tag('g:link', link),
      main ? tag('g:image_link', main.url) : '',
      ...more.slice(0, 10).map((m) => tag('g:additional_image_link', m.url)),
      tag('g:availability', p.stock > 0 ? 'in_stock' : 'out_of_stock'),
      tag(
        'g:price',
        eur(p.compareAtCents && p.compareAtCents > p.priceCents ? p.compareAtCents : p.priceCents),
      ),
      p.compareAtCents && p.compareAtCents > p.priceCents
        ? tag('g:sale_price', eur(p.priceCents))
        : '',
      tag('g:condition', 'new'),
      tag('g:brand', 'Mermok'),
      tag('g:identifier_exists', 'no'),
      tag('g:material', p.material),
      p.category ? tag('g:product_type', p.category.name) : '',
      p.weightG ? tag('g:shipping_weight', `${p.weightG} g`) : '',
      `<g:shipping>${tag('g:country', 'DE')}${tag('g:service', 'DHL Standard')}${tag('g:price', eur(p.priceCents >= threshold ? 0 : standard))}</g:shipping>`,
      '</item>',
    ].join('');
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Mermok – handgemachte Kupfer-Deko aus Ägypten</title>
<link>${SITE_URL}/de</link>
<description>Produktfeed von Mermok (Preise in EUR inkl. MwSt.)</description>
${items.join('\n')}
</channel>
</rss>
`;
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
