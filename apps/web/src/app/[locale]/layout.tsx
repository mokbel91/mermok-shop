import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, IBM_Plex_Sans_Arabic, Jost, Noto_Naskh_Arabic } from 'next/font/google';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { dirOf, type CategoryDto, type Locale, type ProductListItemDto, type SiteSettingsDto } from '@mermok/shared';
import { routing } from '@/i18n/routing';
import { getCategories, getProducts, getSettings } from '@/lib/api';
import { SITE_URL } from '@/lib/format';
import { Providers } from '@/components/providers/Providers';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { MiniCart } from '@/components/layout/MiniCart';
import { MobileMenu } from '@/components/layout/MobileMenu';
import { SearchOverlay } from '@/components/layout/SearchOverlay';
import { CookieConsent } from '@/components/layout/CookieConsent';
import { HiddenTexts } from '@/components/HiddenTexts';
import { LocaleAutoSwitch } from '@/components/layout/LocaleAutoSwitch';
import { JsonLd } from '@/components/seo/JsonLd';
import { Truck } from 'lucide-react';

// Fonts are downloaded at build time and self-hosted (GDPR: no Google CDN at runtime).
const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-cormorant', display: 'swap' });
const jost = Jost({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-jost', display: 'swap' });
const naskh = Noto_Naskh_Arabic({ subsets: ['arabic'], weight: ['500', '600'], variable: '--font-naskh', display: 'swap', preload: false });
const plexArabic = IBM_Plex_Sans_Arabic({ subsets: ['arabic'], weight: ['400', '500', '600'], variable: '--font-plex-arabic', display: 'swap', preload: false });

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = { themeColor: '#fbf7f2', width: 'device-width', initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'common' });
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: 'Mermok', template: '%s | Mermok' },
    description: t('brandTagline'),
    applicationName: 'Mermok',
    // Search Console ownership: GOOGLE_SITE_VERIFICATION / BING_SITE_VERIFICATION (optional)
    verification: {
      ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
      ...(process.env.BING_SITE_VERIFICATION ? { other: { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } } : {}),
    },
    twitter: { card: 'summary_large_image' },
  };
}

const SOCIAL_LINKS = (process.env.SOCIAL_LINKS ?? '')
  .split(',')
  .map((u) => u.trim())
  .filter((u) => /^https:\/\/[^/]+\/.+/.test(u));

const FALLBACK_SETTINGS: SiteSettingsDto = {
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
};

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    return fallback;
  }
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!hasLocale(routing.locales, raw)) notFound();
  const locale = raw as Locale;
  setRequestLocale(locale);

  const [t, tHome, categories, settings, gift] = await Promise.all([
    getTranslations({ locale, namespace: 'common' }),
    getTranslations({ locale, namespace: 'home.meta' }),
    safe<CategoryDto[]>(getCategories(locale), []),
    safe(getSettings(locale), FALLBACK_SETTINGS),
    safe(getProducts(locale, { featured: true, maxPrice: 6000, pageSize: 1, sort: 'featured' }), { items: [] as ProductListItemDto[], total: 0, page: 1, pageSize: 1 }),
  ]);

  return (
    <html lang={locale} dir={dirOf(locale)} className={`${cormorant.variable} ${jost.variable} ${naskh.variable} ${plexArabic.variable}`}>
      <body>
        <NextIntlClientProvider>
          <Providers>
            <a className="skip-link" href="#main">
              {t('skip')}
            </a>
            <LocaleAutoSwitch />
            <div className="ann">
              <Truck size={16} strokeWidth={1.5} aria-hidden /> {t('announcement')}
            </div>
            <Header categories={categories} giftProduct={gift.items[0] ?? null} />
            <main id="main" tabIndex={-1}>
              {children}
            </main>
            <Footer locale={locale} categories={categories} />
            <MiniCart />
            <MobileMenu contactEmail={settings.contactEmail} freeShippingThresholdCents={settings.freeShippingThresholdCents} />
            <SearchOverlay />
            <CookieConsent />
            <HiddenTexts />
          </Providers>
        </NextIntlClientProvider>
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'OnlineStore',
            '@id': `${SITE_URL}/#organization`,
            name: 'Mermok',
            alternateName: 'Mermok.de',
            ...(settings.legalEntity ? { legalName: settings.legalEntity } : {}),
            url: SITE_URL,
            logo: { '@type': 'ImageObject', url: `${SITE_URL}/brand/mermok-logo-600.png`, width: 600, height: 503 },
            image: `${SITE_URL}/images/hero.jpg`,
            description: tHome('description'),
            email: settings.contactEmail,
            areaServed: { '@type': 'Country', name: 'DE' },
            contactPoint: {
              '@type': 'ContactPoint',
              contactType: 'customer service',
              email: settings.contactEmail,
              availableLanguage: ['de', 'en', 'ar'],
            },
            hasMerchantReturnPolicy: {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'DE',
              returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
              merchantReturnDays: 14,
              returnMethod: 'https://schema.org/ReturnByMail',
            },
            // only real profiles (SOCIAL_LINKS="https://instagram.com/mermok.de,…")
            ...(SOCIAL_LINKS.length ? { sameAs: SOCIAL_LINKS } : {}),
          }}
        />
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            '@id': `${SITE_URL}/#website`,
            name: 'Mermok',
            alternateName: 'Mermok.de',
            url: `${SITE_URL}/${locale}`,
            inLanguage: locale,
            publisher: { '@id': `${SITE_URL}/#organization` },
            potentialAction: {
              '@type': 'SearchAction',
              target: `${SITE_URL}/${locale}/${locale === 'de' ? 'suche' : 'search'}?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          }}
        />
      </body>
    </html>
  );
}
