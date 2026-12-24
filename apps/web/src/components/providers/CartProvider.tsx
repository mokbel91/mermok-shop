'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocale } from 'next-intl';
import type { CartDto, DeliveryMethod } from '@mermok/shared';
import { api, ApiError } from '@/lib/client-api';
import { track } from '@/lib/track';

interface CartState {
  cart: CartDto | null;
  /** item count for badges: the live cart, or the last known count until it has loaded */
  count: number;
  ready: boolean;
  busy: boolean;
  error: string | null;
  /** Name of the last added item – shown in the mini-cart ("Added: …"). */
  lastAdded: string | null;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  refresh: () => Promise<void>;
  addItem: (productId: string, quantity: number, opts?: { variantIds?: string[]; name?: string; openDrawer?: boolean }) => Promise<boolean>;
  updateQuantity: (lineId: string, quantity: number) => Promise<void>;
  removeLine: (lineId: string) => Promise<void>;
  setOptions: (opts: { deliveryMethod?: DeliveryMethod; giftWrap?: boolean }) => Promise<void>;
  clearError: () => void;
}

const Ctx = createContext<CartState | null>(null);

/** Server-side cart (FR-24): all prices/VAT/shipping come from the API. */
export function CartProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const [cart, setCart] = useState<CartDto | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // last known item count, so the header badge does not blink to 0 while a page (or a language switch) reloads the cart
  const [cachedCount, setCachedCount] = useState(0);
  useEffect(() => {
    try {
      setCachedCount(Number(sessionStorage.getItem('mk_cart_count')) || 0);
    } catch {
      /* storage blocked */
    }
  }, []);
  useEffect(() => {
    if (!cart) return;
    try {
      sessionStorage.setItem('mk_cart_count', String(cart.itemCount));
    } catch {
      /* storage blocked */
    }
  }, [cart]);

  const refresh = useCallback(async () => {
    try {
      setCart(await api<CartDto>('/cart', { locale }));
    } catch {
      /* keep previous */
    } finally {
      setReady(true);
    }
  }, [locale]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = useCallback(async (fn: () => Promise<CartDto>) => {
    setBusy(true);
    setError(null);
    try {
      setCart(await fn());
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const addItem = useCallback<CartState['addItem']>(
    async (productId, quantity, opts = {}) => {
      const ok = await run(() =>
        api<CartDto>('/cart/items', { body: { productId, quantity, variantIds: opts.variantIds ?? [] }, locale }),
      );
      if (ok) {
        track('cart', productId);
        setLastAdded(opts.name ?? null);
        if (opts.openDrawer !== false) setDrawerOpen(true);
      }
      return ok;
    },
    [run, locale],
  );

  const updateQuantity = useCallback(
    async (lineId: string, quantity: number) => {
      await run(() => api<CartDto>(`/cart/items/${lineId}`, { method: 'PATCH', body: { quantity }, locale }));
    },
    [run, locale],
  );

  const removeLine = useCallback(
    async (lineId: string) => {
      await run(() => api<CartDto>(`/cart/items/${lineId}`, { method: 'DELETE', locale }));
    },
    [run, locale],
  );

  const setOptions = useCallback(
    async (opts: { deliveryMethod?: DeliveryMethod; giftWrap?: boolean }) => {
      await run(() => api<CartDto>('/cart', { method: 'PATCH', body: opts, locale }));
    },
    [run, locale],
  );

  return (
    <Ctx.Provider
      value={{
        cart,
        count: cart?.itemCount ?? cachedCount,
        ready,
        busy,
        error,
        lastAdded,
        drawerOpen,
        openDrawer: () => setDrawerOpen(true),
        closeDrawer: () => {
          setDrawerOpen(false);
          setLastAdded(null);
        },
        refresh,
        addItem,
        updateQuantity,
        removeLine,
        setOptions,
        clearError: () => setError(null),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCart outside CartProvider');
  return ctx;
}
