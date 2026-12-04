'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ProductListItemDto } from '@mermok/shared';
import { api } from '@/lib/client-api';
import { useAuth } from './AuthProvider';

const KEY = 'mk_wishlist';

interface WishlistState {
  ids: string[];
  has: (productId: string) => boolean;
  toggle: (productId: string) => void;
  remove: (productId: string) => void;
}

const Ctx = createContext<WishlistState | null>(null);

function readLocal(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeLocal(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* storage unavailable */
  }
}

/** FR-36: stored locally without login, merged into the account on login. */
export function WishlistProvider({ children }: { children: ReactNode }) {
  const { customer } = useAuth();
  const [ids, setIds] = useState<string[]>([]);
  const synced = useRef<string | null>(null);

  useEffect(() => setIds(readLocal()), []);

  useEffect(() => {
    if (!customer || synced.current === customer.id) return;
    synced.current = customer.id;
    void api<ProductListItemDto[]>('/me/wishlist/sync', { body: { productIds: readLocal() } })
      .then((items) => {
        const merged = items.map((p) => p.id);
        setIds(merged);
        writeLocal(merged);
      })
      .catch(() => undefined);
  }, [customer]);

  const update = useCallback(
    (productId: string, add: boolean) => {
      setIds((prev) => {
        const next = add ? [productId, ...prev.filter((i) => i !== productId)] : prev.filter((i) => i !== productId);
        writeLocal(next);
        return next;
      });
      if (customer) {
        void api(`/me/wishlist/${productId}`, { method: add ? 'PUT' : 'DELETE' }).catch(() => undefined);
      }
    },
    [customer],
  );

  const has = useCallback((id: string) => ids.includes(id), [ids]);

  return (
    <Ctx.Provider
      value={{
        ids,
        has,
        toggle: (id) => update(id, !ids.includes(id)),
        remove: (id) => update(id, false),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useWishlist outside WishlistProvider');
  return ctx;
}
