import { defineRouting } from 'next-intl/routing';
import { DEFAULT_LOCALE, LOCALES } from '@mermok/shared';

/**
 * Localized URLs (BRD sitemap). German paths are the primary market;
 * EN and AR share English paths. Keys are the internal route names.
 */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: 'always',
  // Only the bare "/" is redirected by Accept-Language; prefixed URLs are never
  // redirected server-side, so search bots still see every locale. A saved choice
  // (localStorage) and the browser language are applied client-side by LocaleAutoSwitch.
  localeDetection: true,
  localeCookie: false,
  pathnames: {
    '/': '/',
    '/shop': '/shop',
    '/shop/[category]': '/shop/[category]',
    '/p/[slug]': '/p/[slug]',
    '/unique': { de: '/unikate', en: '/unique-pieces', ar: '/unique-pieces' },
    '/gifts': { de: '/geschenkideen', en: '/gift-ideas', ar: '/gift-ideas' },
    '/search': { de: '/suche', en: '/search', ar: '/search' },
    '/wishlist': { de: '/merkliste', en: '/wishlist', ar: '/wishlist' },
    '/cart': { de: '/warenkorb', en: '/cart', ar: '/cart' },
    '/checkout': { de: '/kasse', en: '/checkout', ar: '/checkout' },
    '/checkout/delivery': { de: '/kasse/versand', en: '/checkout/delivery', ar: '/checkout/delivery' },
    '/checkout/review': { de: '/kasse/pruefen', en: '/checkout/review', ar: '/checkout/review' },
    '/checkout/thank-you': { de: '/kasse/danke', en: '/checkout/thank-you', ar: '/checkout/thank-you' },
    '/account': { de: '/konto', en: '/account', ar: '/account' },
    '/account/login': { de: '/konto/anmelden', en: '/account/login', ar: '/account/login' },
    '/account/register': { de: '/konto/registrieren', en: '/account/register', ar: '/account/register' },
    '/account/password': { de: '/konto/passwort', en: '/account/password', ar: '/account/password' },
    '/account/verify': { de: '/konto/bestaetigen', en: '/account/verify', ar: '/account/verify' },
    '/manufacturing': { de: '/herstellung', en: '/manufacturing', ar: '/manufacturing' },
    '/about': { de: '/ueber-uns', en: '/about', ar: '/about' },
    '/contact': { de: '/kontakt', en: '/contact', ar: '/contact' },
    '/faq': '/faq',
    '/withdrawal': { de: '/widerruf', en: '/withdrawal', ar: '/withdrawal' },
    '/order-status': { de: '/bestellstatus', en: '/order-status', ar: '/order-status' },
    '/newsletter': '/newsletter',
    // CMS pages (legal texts etc.) by their per-locale slug, e.g. /de/impressum, /en/imprint
    '/[page]': '/[page]',
  },
});

export type AppPathname = keyof typeof routing.pathnames;

/** CMS page keys → slug per locale (mirrors the seed; used for footer links). */
export const LEGAL_SLUGS = {
  impressum: { de: 'impressum', en: 'imprint', ar: 'imprint' },
  datenschutz: { de: 'datenschutz', en: 'privacy', ar: 'privacy' },
  agb: { de: 'agb', en: 'terms', ar: 'terms' },
  widerrufsbelehrung: { de: 'widerrufsbelehrung', en: 'cancellation-policy', ar: 'cancellation-policy' },
  versand: { de: 'versand', en: 'shipping', ar: 'shipping' },
  barrierefreiheit: { de: 'barrierefreiheit', en: 'accessibility', ar: 'accessibility' },
  pflege: { de: 'kupfer-pflege', en: 'copper-care', ar: 'copper-care' },
} as const;
export type LegalKey = keyof typeof LEGAL_SLUGS;
