import { formatPrice } from '@mermok/shared';
import { LEGAL_SLUGS } from '@/i18n/routing';
import { getCategories, getSettings } from '@/lib/api';
import { allProducts } from '@/lib/catalog-export';
import { SITE_URL } from '@/lib/format';

// built per request from live shop data – a build-time copy (CI has no API) would be empty
export const dynamic = 'force-dynamic';

/**
 * /llms.txt – a short, factual map of the shop for AI assistants (llmstxt.org format):
 * what Mermok is, where things are, current products with their URLs. Built from live shop data.
 */
export async function GET() {
  const de = `${SITE_URL}/de`;
  const en = `${SITE_URL}/en`;
  const [settings, categories, products] = await Promise.all([
    getSettings('de').catch(() => null),
    getCategories('de').catch(() => []),
    allProducts('de').catch(() => []),
  ]);
  const threshold = formatPrice(settings?.freeShippingThresholdCents ?? 10000, 'de');
  const page = (key: keyof typeof LEGAL_SLUGS) => `${de}/${LEGAL_SLUGS[key].de}`;

  const lines = [
    '# Mermok',
    '',
    `> Mermok (${SITE_URL.replace(/^https?:\/\//, '')}) is an online shop for handmade copper home décor from Egypt – candelabras, candle holders, vases, napkin holders and serving trays – selling to customers in Germany. Made in small batches in the Mermok workshop (${settings?.workshopAddress ?? 'Cairo, Egypt'}). Prices in EUR incl. VAT; DHL shipping within Germany, free from ${threshold}; 14-day right of withdrawal.`,
    '',
    'The shop is available in German (primary), English and Arabic. German URLs start with /de, English with /en.',
    '',
    '## Shop',
    `- [All products](${de}/shop): every piece currently available`,
    ...categories.map((c) => `- [${c.name}](${de}/shop/${c.slug}): ${c.productCount} pieces`),
    `- [Gift ideas](${de}/geschenkideen): pieces by budget and occasion, gift wrapping available`,
    `- [Unique pieces](${de}/unikate): one-of-a-kind items`,
    '',
    '## Products',
    ...products.map(
      (p) =>
        `- [${p.name}](${de}/p/${p.slug}): ${p.material}, ${formatPrice(p.priceCents, 'de')}${p.stock > 0 ? '' : ' (sold out)'}`,
    ),
    '',
    '## About and service',
    `- [About Mermok](${de}/ueber-uns)`,
    `- [How the pieces are made](${de}/herstellung)`,
    `- [Copper care](${page('pflege')})`,
    `- [Shipping](${page('versand')})`,
    `- [Cancellation policy](${page('widerrufsbelehrung')})`,
    `- [FAQ](${de}/faq)`,
    `- [Contact](${de}/kontakt): ${settings?.contactEmail ?? 'vertrieb@mermok.de'}`,
    `- [Imprint](${page('impressum')})`,
    '',
    '## Optional',
    `- [English version](${en})`,
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    '',
  ];
  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
