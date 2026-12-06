'use client';

import { ChevronDown, Heart, Menu, Search, ShoppingBag, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import type { CategoryDto, ProductListItemDto } from '@mermok/shared';
import { Link, usePathname } from '@/i18n/navigation';
import { useCart } from '@/components/providers/CartProvider';
import { useUi } from '@/components/providers/UiProvider';
import { useWishlist } from '@/components/providers/WishlistProvider';
import { Logo } from '@/components/ui/Logo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MegaMenu } from './MegaMenu';

/** Sticky header (FR-01) with mega-menu (FR-02). */
export function Header({ categories, giftProduct }: { categories: CategoryDto[]; giftProduct?: ProductListItemDto | null }) {
  const t = useTranslations('common');
  const pathname = usePathname();
  const { cart, openDrawer } = useCart();
  const { ids } = useWishlist();
  const { open } = useUi();
  const [mega, setMega] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const count = cart?.itemCount ?? 0;

  useEffect(() => setMega(false), [pathname]);

  const is = (p: string) => (p === '/' ? pathname === '/' : pathname.startsWith(p));
  const hoverOpen = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setMega(true);
  };
  const hoverClose = () => {
    closeTimer.current = setTimeout(() => setMega(false), 150);
  };

  return (
    <header className="hd">
      <div className="wrap hd-in">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="ib burger" type="button" aria-label={t('nav.openMenu')} onClick={() => open('menu')}>
            <Menu size={24} strokeWidth={1.5} aria-hidden />
          </button>
          <Link className="logo" href="/" aria-label="Mermok – Start">
            <span className="hide-m">
              <Logo height={34} />
            </span>
            <span className="show-m">
              <Logo height={28} />
            </span>
          </Link>
        </div>
        <nav className="nav" aria-label={t('nav.main')}>
          <Link href="/" className={clsx(is('/') && 'on')} aria-current={is('/') ? 'page' : undefined}>
            {t('nav.home')}
          </Link>
          <div onMouseEnter={hoverOpen} onMouseLeave={hoverClose} style={{ display: 'flex' }}>
            <Link href="/shop" className={clsx((is('/shop') || is('/p')) && 'on')}>
              {t('nav.products')}
            </Link>
            <button
              type="button"
              aria-expanded={mega}
              aria-controls="mega-menu"
              aria-label={t('nav.products')}
              onClick={() => setMega((m) => !m)}
              className="mega-toggle"
            >
              <ChevronDown size={14} strokeWidth={1.5} aria-hidden />
            </button>
          </div>
          <Link href="/unique" className={clsx(is('/unique') && 'on')}>
            {t('nav.unique')}
          </Link>
          <Link href="/manufacturing" className={clsx(is('/manufacturing') && 'on')}>
            {t('nav.manufacturing')}
          </Link>
          <Link href="/about" className={clsx(is('/about') && 'on')}>
            {t('nav.about')}
          </Link>
          <Link href="/contact" className={clsx(is('/contact') && 'on')}>
            {t('nav.contact')}
          </Link>
        </nav>
        <div className="acts">
          <button className="ib" type="button" aria-label={t('header.search')} onClick={() => open('search')}>
            <Search size={22} strokeWidth={1.5} aria-hidden />
          </button>
          <Link className="ib hide-m" href="/wishlist" aria-label={t('header.wishlistCount', { count: ids.length })}>
            <Heart size={22} strokeWidth={1.5} aria-hidden />
            {ids.length > 0 && <span className="cnt" aria-hidden>{ids.length}</span>}
          </Link>
          <Link className="ib hide-m" href="/account" aria-label={t('header.account')}>
            <User size={22} strokeWidth={1.5} aria-hidden />
          </Link>
          <button className="ib" type="button" aria-label={t('header.cart', { count })} onClick={openDrawer}>
            <ShoppingBag size={22} strokeWidth={1.5} aria-hidden />
            {count > 0 && <span className="cnt" aria-hidden>{count}</span>}
          </button>
          <LanguageSwitcher />
        </div>
      </div>
      {mega && (
        <div onMouseEnter={hoverOpen} onMouseLeave={hoverClose}>
          <MegaMenu categories={categories} giftProduct={giftProduct} onClose={() => setMega(false)} />
        </div>
      )}
    </header>
  );
}
