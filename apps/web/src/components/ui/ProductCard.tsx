'use client';

import Image from 'next/image';
import { Layers, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import clsx from 'clsx';
import type { ProductListItemDto } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { useCart } from '@/components/providers/CartProvider';
import { Price } from './Price';
import { ProductBadge } from './ProductBadge';
import { WishlistButton } from './WishlistButton';
import { track } from '@/lib/track';

/**
 * Design-system ProductCard (FR-15): 4:5 image (hover = second image), name,
 * material, price incl. VAT, wishlist heart and quick add.
 * The link and the buttons are siblings (no nested interactive elements).
 */
export function ProductCard({
  product,
  featured = false,
  priority = false,
  sizes = '(max-width: 900px) 50vw, 300px',
  quickAdd = true,
}: {
  product: ProductListItemDto;
  featured?: boolean;
  priority?: boolean;
  sizes?: string;
  /** false where the page shows its own add-to-cart button (wishlist), so there is only one */
  quickAdd?: boolean;
}) {
  const t = useTranslations('common.product');
  const { addItem, busy } = useCart();
  const [img, alt] = product.images;
  const soldOut = product.stock <= 0;

  return (
    <article className={clsx('card', featured && 'card-f')}>
      <Link href={{ pathname: '/p/[slug]', params: { slug: product.slug } }} className="card-link" onClick={() => track('click', product.id)}>
        <div className="card-img">
          {img && (
            <Image src={img.url} alt={product.name} fill sizes={sizes} priority={priority} />
          )}
          {alt && <Image src={alt.url} alt="" fill sizes={sizes} className="alt-img" aria-hidden />}
        </div>
        <div className="card-b">
          <h3 className="card-n">{product.name}</h3>
          <span className="card-m">
            <Layers size={14} strokeWidth={1.5} aria-hidden />{' '}
            {product.material.split('(')[0].trim() || t('pureCopper')}
          </span>
          <div className="card-p">
            {product.compareAtCents ? (
              <s>
                <Price cents={product.compareAtCents} />
              </s>
            ) : null}
            <Price cents={product.priceCents} />
          </div>
        </div>
      </Link>
      <div className="card-over">
        <ProductBadge badge={product.badge} stock={product.stock} className="card-badge" />
        <WishlistButton productId={product.id} className="card-wish" />
        {!soldOut && quickAdd && !product.hasVariants && (
          <button
            type="button"
            className="btn btn-p btn-sm card-quick"
            disabled={busy}
            onClick={() => void addItem(product.id, 1, { name: product.name })}
          >
            <ShoppingBag size={16} strokeWidth={1.5} aria-hidden /> {t('quickAdd')}
          </button>
        )}
      </div>
    </article>
  );
}
