'use client';

import type { ReactNode } from 'react';
import { AuthProvider } from './AuthProvider';
import { CartProvider } from './CartProvider';
import { UiProvider } from './UiProvider';
import { WishlistProvider } from './WishlistProvider';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <UiProvider>
      <AuthProvider>
        <WishlistProvider>
          <CartProvider>{children}</CartProvider>
        </WishlistProvider>
      </AuthProvider>
    </UiProvider>
  );
}
