'use client';

import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import type { ProductDetailDto, VariantDto } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { useCart } from '@/components/providers/CartProvider';
import { usePrice } from '@/components/ui/Price';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { WishlistButton } from '@/components/ui/WishlistButton';

/**
 * Variant chips (finish / size), live price, stock, quantity, add to cart and
 * wishlist (FR-17–FR-19). Price shown includes the selected variants' deltas.
 */
export function ProductPurchase({ product, priceNote }: { product: ProductDetailDto; priceNote: React.ReactNode }) {
  const t = useTranslations('product');
  const price = usePrice();
  const { addItem, busy, error } = useCart();

  const groups = useMemo(() => {
    const map = new Map<VariantDto['option'], VariantDto[]>();
    for (const v of product.variants) map.set(v.option, [...(map.get(v.option) ?? []), v]);
    return [...map.entries()];
  }, [product.variants]);

  const [selected, setSelected] = useState<Record<string, string>>(() =>
    Object.fromEntries(groups.map(([opt, vs]) => [opt, (vs.find((v) => v.stock > 0) ?? vs[0]).id])),
  );
  const [qty, setQty] = useState(1);

  const chosen = product.variants.filter((v) => Object.values(selected).includes(v.id));
  const unit = product.priceCents + chosen.reduce((s, v) => s + v.priceDeltaCents, 0);
  const stock = Math.min(product.stock, ...chosen.map((v) => v.stock));
  const soldOut = stock <= 0;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 22, flexWrap: 'wrap' }}>
        <b className="serif" style={{ fontSize: 34, fontWeight: 600 }} aria-live="polite">
          {price(unit)}
        </b>
        {product.compareAtCents ? (
          <s className="muted" style={{ fontSize: 18 }}>
            {price(product.compareAtCents)}
          </s>
        ) : null}
        <span className="cap">{priceNote}</span>
      </div>
      <p className="sm" style={{ marginTop: 10, color: soldOut ? 'var(--color-error-700)' : stock <= 3 ? 'var(--color-warning-700)' : 'var(--color-success-700)' }} role="status">
        {soldOut ? t('soldOut') : stock <= 3 ? t('lowStock', { count: stock }) : t('inStock')}
      </p>

      <div id="purchase" style={{ borderTop: '1px solid var(--color-line)', paddingTop: 22, marginTop: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {groups.map(([opt, variants]) => {
          const current = variants.find((v) => v.id === selected[opt]);
          return (
            <fieldset key={opt} style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="lbl">
                {t(`option.${opt}`)}: <span className="muted" style={{ fontWeight: 400 }}>{current?.label}</span>
              </legend>
              <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
                {variants.map((v) => {
                  const on = selected[opt] === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`chip ${on ? 'chip-sel' : ''}`}
                      aria-pressed={on}
                      disabled={v.stock <= 0}
                      style={v.stock <= 0 ? { opacity: 0.5, textDecoration: 'line-through' } : undefined}
                      onClick={() => {
                        setSelected((s) => ({ ...s, [opt]: v.id }));
                        setQty(1);
                      }}
                    >
                      {v.label}
                      {v.priceDeltaCents ? `  ${v.priceDeltaCents > 0 ? '+' : '−'}${price(Math.abs(v.priceDeltaCents))}` : ''}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {!soldOut && <QuantityStepper value={qty} max={Math.max(1, stock)} onChange={setQty} />}
          {soldOut ? (
            <Link className="btn btn-s" href="/contact" style={{ flex: 1, minWidth: 200 }}>
              {t('requestCustom')}
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-p"
              style={{ flex: 1, minWidth: 200 }}
              disabled={busy}
              onClick={() => void addItem(product.id, qty, { variantIds: chosen.map((v) => v.id), name: product.name })}
            >
              <ShoppingBag size={18} strokeWidth={1.5} aria-hidden /> {t('addToCart')}
            </button>
          )}
          <WishlistButton productId={product.id} className="ibb" size={22} />
        </div>
        {error && (
          <p className="alert alert-err" role="alert">
            {error}
          </p>
        )}
      </div>
    </>
  );
}
