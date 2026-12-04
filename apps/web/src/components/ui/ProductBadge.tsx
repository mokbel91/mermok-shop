'use client';

import { useTranslations } from 'next-intl';
import type { ProductBadge as Badge } from '@mermok/shared';
import clsx from 'clsx';

const STYLE: Record<Badge, string> = {
  NEW: '',
  BESTSELLER: 'badge-d',
  HANDMADE: '',
  LOW_STOCK: 'badge-w',
  SOLD_OUT: 'badge-m',
};

export function ProductBadge({ badge, stock, className }: { badge?: Badge | null; stock: number; className?: string }) {
  const t = useTranslations('common.product.badge');
  if (!badge) return null;
  return <span className={clsx('badge', STYLE[badge], className)}>{t(badge, { count: stock })}</span>;
}
