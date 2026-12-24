'use client';

import { Heart, Share2, ShoppingBag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import type { Paginated, ProductListItemDto } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/client-api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useCart } from '@/components/providers/CartProvider';
import { useWishlist } from '@/components/providers/WishlistProvider';
import { ProductCard } from '@/components/ui/ProductCard';
import styles from './catalog.module.css';

/** Wishlist (FR-36): local first, synced to the account when signed in; move to cart. */
export function WishlistView() {
  const t = useTranslations('shop.wishlist');
  const locale = useLocale();
  const { ids, remove } = useWishlist();
  const { customer } = useAuth();
  const { addItem, busy } = useCart();
  const [products, setProducts] = useState<ProductListItemDto[] | null>(null);
  const [copied, setCopied] = useState(false);
  const key = ids.join(',');

  useEffect(() => {
    if (!key) {
      setProducts([]);
      return;
    }
    api<Paginated<ProductListItemDto>>(`/products?ids=${encodeURIComponent(key)}&pageSize=48`, { locale })
      .then((r) => {
        const order = key.split(',');
        setProducts([...r.items].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)));
      })
      .catch(() => setProducts([]));
  }, [key, locale]);

  if (products === null) {
    // visible loading state instead of an empty page while the list is fetched
    return (
      <div style={{ minHeight: 320 }} aria-busy="true">
        <h1 className="h1">{t('title')}</h1>
        <p className="body muted" role="status" style={{ marginTop: 8 }}>
          {t('loading')}
        </p>
        <ul className="g4" style={{ listStyle: 'none', margin: '32px 0 0', padding: 0 }} aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="card-img" style={{ borderRadius: 'var(--radius-lg)', opacity: 0.6 }} />
          ))}
        </ul>
      </div>
    );
  }

  const count = products.length;

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 32 }}>
        <div>
          <h1 className="h1">{t('title')}</h1>
          {count > 0 && (
            <p className="body muted" style={{ marginTop: 8 }}>
              {customer ? (
                t('countSynced', { count })
              ) : (
                <>
                  {t('count', { count })} <Link href="/account/login">{t('signIn')}</Link> {t('signInSuffix')}
                </>
              )}
            </p>
          )}
        </div>
        {count > 0 && (
          <button
            className="btn btn-s btn-sm"
            type="button"
            onClick={async () => {
              const url = window.location.href;
              const text = products.map((p) => `${p.name}: ${window.location.origin}/${locale}/p/${p.slug}`).join('\n');
              try {
                if (navigator.share) await navigator.share({ title: t('title'), text, url });
                else {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                }
              } catch {
                /* cancelled */
              }
            }}
          >
            <Share2 size={16} strokeWidth={1.5} aria-hidden /> {copied ? t('copied') : t('share')}
          </button>
        )}
      </div>

      {count === 0 ? (
        <div className="panel" style={{ padding: '48px 32px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <span style={{ color: 'var(--color-copper-500)' }}>
            <Heart size={40} strokeWidth={1.5} aria-hidden />
          </span>
          <h2 className="h3">{t('emptyTitle')}</h2>
          <p className="body muted">{t('empty')}</p>
          <Link className="btn btn-p btn-sm" href="/shop">
            {t('discover')}
          </Link>
        </div>
      ) : (
        <ul className="g4" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {products.map((p) => (
            <li key={p.id} className={styles.wishItem}>
              <ProductCard product={p} quickAdd={false} />
              {p.stock > 0 ? (
                <button
                  type="button"
                  className="btn btn-p btn-sm btn-w"
                  disabled={busy}
                  onClick={async () => {
                    if (await addItem(p.id, 1, { name: p.name })) remove(p.id);
                  }}
                >
                  <ShoppingBag size={16} strokeWidth={1.5} aria-hidden /> {t('moveToCart')}
                </button>
              ) : (
                <button type="button" className="btn btn-s btn-sm btn-w" onClick={() => remove(p.id)}>
                  {t('unavailable')} · {t('remove')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
