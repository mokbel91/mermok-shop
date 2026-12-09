import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/format';

// read at request time, so the switches below work without a rebuild
export const dynamic = 'force-dynamic';

/** Search engines and AI *search/answer* crawlers (they fetch pages to cite and link them). */
const SEARCH_BOTS = [
  'Googlebot',
  'Bingbot',
  'Applebot',
  'DuckDuckBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
];

/** AI *training* crawlers – allowed by default (the brand becomes known to the models); BLOCK_AI_TRAINING=true blocks them. */
const TRAINING_BOTS = [
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'meta-externalagent',
];

/** Thin/private pages (cart, checkout, account, search, wishlist) are disallowed and also noindex. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.NEXT_PUBLIC_NOINDEX === 'true') {
    return { rules: { userAgent: '*', disallow: '/' } }; // staging
  }
  const privatePaths = [
    'warenkorb',
    'cart',
    'kasse',
    'checkout',
    'konto',
    'account',
    'suche',
    'search',
    'merkliste',
    'wishlist',
  ];
  const disallow = [
    '/api/',
    ...['de', 'en', 'ar'].flatMap((l) => privatePaths.map((p) => `/${l}/${p}`)),
  ];
  const blockTraining = process.env.BLOCK_AI_TRAINING === 'true';
  return {
    rules: [
      { userAgent: SEARCH_BOTS, allow: '/', disallow },
      blockTraining
        ? { userAgent: TRAINING_BOTS, disallow: '/' }
        : { userAgent: TRAINING_BOTS, allow: '/', disallow },
      { userAgent: '*', allow: '/', disallow },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
