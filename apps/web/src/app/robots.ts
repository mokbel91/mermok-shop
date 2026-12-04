import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/format';

/** Thin/private pages (cart, checkout, account, search, wishlist) are disallowed and also noindex. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.NEXT_PUBLIC_NOINDEX === 'true') {
    return { rules: { userAgent: '*', disallow: '/' } }; // staging
  }
  const privatePaths = ['warenkorb', 'cart', 'kasse', 'checkout', 'konto', 'account', 'suche', 'search', 'merkliste', 'wishlist'];
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', ...['de', 'en', 'ar'].flatMap((l) => privatePaths.map((p) => `/${l}/${p}`))],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
