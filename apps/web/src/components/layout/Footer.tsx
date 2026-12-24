import { getTranslations } from 'next-intl/server';
import type { CategoryDto, Locale } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { LEGAL_SLUGS, type LegalKey } from '@/i18n/routing';
import { Logo } from '@/components/ui/Logo';
import { CookieSettingsButton } from './CookieConsent';
import { NewsletterForm } from './NewsletterForm';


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
                <Link href="/gifts">{t('footer.giftIdeas')}</Link>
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
          {/* manual checkout: bank transfer is the only payment method (no card/PayPal provider connected) */}
          <div className="pay">
            <span>{t('footer.bankTransfer')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
