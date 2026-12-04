'use client';

import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import clsx from 'clsx';
import { useWishlist } from '@/components/providers/WishlistProvider';

export function WishlistButton({
  productId,
  className,
  size = 20,
}: {
  productId: string;
  className?: string;
  size?: number;
}) {
  const t = useTranslations('common.product');
  const { has, toggle } = useWishlist();
  const on = has(productId);
  return (
    <button
      type="button"
      className={clsx('ib', className)}
      aria-pressed={on}
      aria-label={on ? t('removeFromWishlist') : t('addToWishlist')}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(productId);
      }}
      style={on ? { color: 'var(--color-copper-500)' } : undefined}
    >
      <Heart size={size} strokeWidth={1.5} fill={on ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}
