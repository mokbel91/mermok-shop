import { getTranslations } from 'next-intl/server';
import type { CategoryDto, Locale } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { LEGAL_SLUGS, type LegalKey } from '@/i18n/routing';
import { Logo } from '@/components/ui/Logo';
import { CookieSettingsButton } from './CookieConsent';
import { NewsletterForm } from './NewsletterForm';

const SOCIAL = [
  { name: 'Instagram', href: 'https://instagram.com/', path: 'M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37zM17.5 6.5h.01', rect: true },
  { name: 'Facebook', href: 'https://facebook.com/', path: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z' },
  { name: 'YouTube', href: 'https://youtube.com/', path: 'M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17M10 15l5-3-5-3z' },
  { name: 'LinkedIn', href: 'https://linkedin.com/', path: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4' },
];

/** Footer (FR-03) with legal links (Impressum within 2 clicks, §5 DDG) and newsletter. */
export async function Footer({ locale, categories }: { locale: Locale; categories: CategoryDto[] }) {
  const t = await getTranslations({ locale, namespace: 'common' });
  const legal = (key: LegalKey) => ({ pathname: '/[page]' as const, params: { page: LEGAL_SLUGS[key][locale] } });

  return (
    <footer className="ft">
      <div className="wrap">
        <div className="ft-top">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <Link className="logo" href="/" aria-label="Mermok">
              <Logo height={30} />
            </Link>
            <p className="sm muted" style={{ maxWidth: 260 }}>
              {t('brandTagline')}
            </p>
            <ul style={{ display: 'flex', flexDirection: 'row', gap: 6 }}>
              {SOCIAL.map((s) => (
                <li key={s.name}>
                  <a className="ib ibb" href={s.href} target="_blank" rel="noopener noreferrer" aria-label={t('footer.social', { network: s.name })}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      {s.rect && <rect width="20" height="20" x="2" y="2" rx="5" />}
                      <path d={s.path} />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>{t('footer.shop')}</h2>
            <ul>
              {categories.map((c) => (
                <li key={c.id}>
                  <Link href={{ pathname: '/shop/[category]', params: { category: c.slug } }}>{c.name}</Link>
                </li>
              ))}
              <li>
                <Link href={{ pathname: '/shop', query: { maxPrice: '5000' } }}>{t('footer.gifts')}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>{t('footer.mermok')}</h2>
            <ul>
              <li>
                <Link href="/about">{t('footer.aboutUs')}</Link>
              </li>
              <li>
                <Link href="/unique">{t('nav.unique')}</Link>
              </li>
              <li>
                <Link href="/manufacturing">{t('nav.manufacturing')}</Link>
              </li>
              <li>
                <Link href="/contact">{t('footer.contactCustom')}</Link>
              </li>
              <li>
                <Link href="/faq">{t('footer.faq')}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>{t('footer.service')}</h2>
            <ul>
              <li>
                <Link href={legal('versand')}>{t('footer.shipping')}</Link>
              </li>
              <li>
                <Link href={legal('widerrufsbelehrung')}>{t('footer.returns')}</Link>
              </li>
              <li>
                <Link href="/withdrawal">{t('footer.withdraw')}</Link>
              </li>
              <li>
                <Link href="/order-status">{t('footer.orderStatus')}</Link>
              </li>
              <li>
                <Link href={legal('pflege')}>{t('footer.care')}</Link>
              </li>
            </ul>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ margin: 0 }}>{t('footer.newsletter')}</h2>
            <p className="sm muted">{t('footer.newsletterText')}</p>
            <NewsletterForm />
            <p className="cap">{t('footer.doubleOptIn')}</p>
          </div>
        </div>
        <div className="ft-bot">
          <span>{t('footer.copyright', { year: new Date().getFullYear() })}</span>
          <ul style={{ display: 'flex', gap: 18, flexWrap: 'wrap', listStyle: 'none', margin: 0, padding: 0 }}>
            <li>
              <Link href={legal('impressum')}>{t('footer.imprint')}</Link>
            </li>
            <li>
              <Link href={legal('datenschutz')}>{t('footer.privacy')}</Link>
            </li>
            <li>
              <Link href={legal('agb')}>{t('footer.terms')}</Link>
            </li>
            <li>
              <Link href={legal('widerrufsbelehrung')}>{t('footer.cancellation')}</Link>
            </li>
            <li>
              <Link href={legal('barrierefreiheit')}>{t('footer.accessibility')}</Link>
            </li>
            <li>
              <CookieSettingsButton label={t('footer.cookieSettings')} />
            </li>
          </ul>
          <div className="pay" aria-label="PayPal, Visa, Mastercard, Apple Pay">
            <span>PayPal</span>
            <span>VISA</span>
            <span>Mastercard</span>
            <span>Apple Pay</span>
            <span>{t('footer.bankTransfer')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
