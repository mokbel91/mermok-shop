'use client';

import { ChevronRight, Heart, Mail, Truck, User, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect } from 'react';
import clsx from 'clsx';
import { formatPrice, LOCALES, LOCALE_LABEL, type Locale } from '@mermok/shared';
import { Link, usePathname } from '@/i18n/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useUi } from '@/components/providers/UiProvider';
import { useWishlist } from '@/components/providers/WishlistProvider';
import { Logo } from '@/components/ui/Logo';
import { storeLocale } from '@/lib/locale-preference';
import { useSwitchLocale } from './LanguageSwitcher';
import { useFocusTrap } from './useFocusTrap';

/** Mobile navigation drawer (Mobile-Menu artboard). */
export function MobileMenu({ contactEmail, freeShippingThresholdCents }: { contactEmail: string; freeShippingThresholdCents: number }) {
  const t = useTranslations('common');
  const locale = useLocale() as Locale;
  const { overlay, close } = useUi();
  const { ids } = useWishlist();
  const { customer } = useAuth();
  const { switchTo } = useSwitchLocale();
  const pathname = usePathname();
  const open = overlay === 'menu';
  const ref = useFocusTrap<HTMLDivElement>(open, close);

  useEffect(() => {
    if (open) close();
    // close when navigating
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (!open) return null;

  const links = [
    { href: '/' as const, label: t('nav.home') },
    { href: '/shop' as const, label: t('nav.products') },
    { href: '/unique' as const, label: t('nav.unique') },
    { href: '/manufacturing' as const, label: t('nav.manufacturing') },
    { href: '/about' as const, label: t('nav.about') },
    { href: '/contact' as const, label: t('nav.contact') },
  ];

  return (
    <>
      <div className="scrim" onClick={close} aria-hidden />
      <div ref={ref} className="drawer drawer-start" role="dialog" aria-modal="true" aria-label={t('nav.main')} style={{ width: 'min(390px, 100vw)' }}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 12px 0 20px', borderBottom: '1px solid var(--color-line)' }}>
          <Logo height={28} />
          <button className="ib" type="button" aria-label={t('nav.closeMenu')} onClick={close}>
            <X size={24} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
        <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column' }}>
          <nav style={{ padding: '8px 20px' }} aria-label={t('nav.main')}>
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={close}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 0', borderBottom: '1px solid var(--color-line)', textDecoration: 'none', color: 'var(--color-ink-900)', fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 500 }}
              >
                {l.label} <ChevronRight size={20} strokeWidth={1.5} className="flip" aria-hidden />
              </Link>
            ))}
          </nav>
          <div style={{ padding: '12px 20px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Link href="/account" onClick={close} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '12px 0', color: 'var(--color-ink-900)', textDecoration: 'none', fontSize: 16 }}>
              <User size={20} strokeWidth={1.5} aria-hidden /> {customer ? t('header.account') : t('header.signIn')}
            </Link>
            <Link href="/wishlist" onClick={close} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '12px 0', color: 'var(--color-ink-900)', textDecoration: 'none', fontSize: 16 }}>
              <Heart size={20} strokeWidth={1.5} aria-hidden /> {t('header.wishlistCount', { count: ids.length })}
            </Link>
          </div>
          <div style={{ padding: '12px 20px' }}>
            <span className="lbl" id="mm-lang">
              {t('header.language')}
            </span>
            <div role="group" aria-labelledby="mm-lang" style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              {LOCALES.map((l) => (
                <button
                  key={l}
                  type="button"
                  lang={l}
                  aria-pressed={l === locale}
                  className={clsx('chip', l === locale && 'chip-on')}
                  onClick={() => {
                    close();
                    storeLocale(l);
                    if (l !== locale) switchTo(l);
                  }}
                >
                  {LOCALE_LABEL[l]}
                </button>
              ))}
            </div>
          </div>
          <div style={{ marginTop: 'auto', background: 'var(--color-cream-100)', padding: 20, fontSize: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Mail size={18} strokeWidth={1.5} aria-hidden /> {contactEmail}
            </span>
            <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Truck size={18} strokeWidth={1.5} aria-hidden />{' '}
              {t('trust.shipping')} · {t('trust.shippingText', { amount: formatPrice(freeShippingThresholdCents, locale) })}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
