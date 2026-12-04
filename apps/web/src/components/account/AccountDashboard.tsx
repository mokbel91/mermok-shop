'use client';

import { Heart, LogOut, MapPin, Package, RotateCcw, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { AddressesSection } from './AddressesSection';
import { OrdersSection } from './OrdersSection';
import { ProfileSection } from './ProfileSection';
import s from './account.module.css';

type Tab = 'orders' | 'addresses' | 'profile';
const TABS: Tab[] = ['orders', 'addresses', 'profile'];

/** Account dashboard (FR-35; Account artboard). */
export function AccountDashboard() {
  const t = useTranslations('account');
  const router = useRouter();
  const pathname = usePathname();
  const { customer, ready, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('orders');

  useEffect(() => {
    const h = window.location.hash.slice(1) as Tab;
    if (TABS.includes(h)) setTab(h);
  }, []);

  useEffect(() => {
    if (ready && !customer) router.replace({ pathname: '/account/login', query: { next: pathname } });
  }, [ready, customer, router, pathname]);

  if (!ready || !customer) {
    return <p className="body" role="status" style={{ paddingBlock: 64 }}>{t('loading')}</p>;
  }

  const select = (next: Tab) => {
    setTab(next);
    history.replaceState(null, '', `#${next}`);
  };
  const icons = { orders: Package, addresses: MapPin, profile: User };

  return (
    <div style={{ paddingBlock: '24px 88px' }}>
      <p className="eyebrow">{t('eyebrow')}</p>
      <h1 className="h1">{customer.firstName ? t('welcome', { name: customer.firstName }) : t('welcomeNoName')}</h1>
      <div className={s.layout}>
        <nav className={`panel ${s.nav}`} aria-label={t('nav.label')}>
          <div role="tablist" aria-orientation="vertical" style={{ display: 'contents' }}>
            {TABS.map((k) => {
              const Icon = icons[k];
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  id={`tab-${k}`}
                  aria-selected={tab === k}
                  aria-controls={`panel-${k}`}
                  className={clsx(s.navItem, tab === k && s.navOn)}
                  onClick={() => select(k)}
                >
                  <Icon size={18} strokeWidth={1.5} aria-hidden /> {t(`nav.${k}`)}
                </button>
              );
            })}
          </div>
          <Link className={s.navItem} href="/wishlist">
            <Heart size={18} strokeWidth={1.5} aria-hidden /> {t('nav.wishlist')}
          </Link>
          <Link className={s.navItem} href="/withdrawal">
            <RotateCcw size={18} strokeWidth={1.5} aria-hidden /> {t('nav.withdrawal')}
          </Link>
          <button
            type="button"
            className={s.navItem}
            onClick={async () => {
              await logout();
              router.replace('/');
            }}
          >
            <LogOut size={18} strokeWidth={1.5} aria-hidden /> {t('nav.logout')}
          </button>
        </nav>
        <div className={s.content} role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'orders' && <OrdersSection email={customer.email} onShowAddresses={() => select('addresses')} />}
          {tab === 'addresses' && <AddressesSection />}
          {tab === 'profile' && <ProfileSection customer={customer} />}
        </div>
      </div>
    </div>
  );
}
