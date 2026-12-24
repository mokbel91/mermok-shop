'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CustomerDto } from '@mermok/shared';
import { api } from '@/lib/client-api';

interface AuthState {
  customer: CustomerDto | null;
  ready: boolean;
  refresh: () => Promise<CustomerDto | null>;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { email: string; password: string; firstName?: string; lastName?: string; locale: string; marketingConsent?: boolean }) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

/** `mk_s` mirrors COOKIES.customerSession in the API. */
function hasSessionMarker(): boolean {
  return typeof document !== 'undefined' && /(?:^|;\s*)mk_s=/.test(document.cookie);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<CustomerDto | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    // Guests have no session marker (set by the API next to the httpOnly auth
    // cookies), so skip the /me + /auth/refresh round trip that would only 401.
    if (!hasSessionMarker()) {
      setCustomer(null);
      setReady(true);
      return null;
    }
    try {
      const me = await api<CustomerDto>('/me');
      setCustomer(me);
      return me;
    } catch (e) {
      // Access token expired → try the refresh token once.
      if ((e as { status?: number }).status === 401) {
        try {
          await api('/auth/refresh', { method: 'POST' });
          const me = await api<CustomerDto>('/me');
          setCustomer(me);
          return me;
        } catch {
          // Session is gone for good: drop the stale marker so we stop asking.
          document.cookie = 'mk_s=; Max-Age=0; path=/';
        }
      }
      setCustomer(null);
      return null;
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string) => {
      await api('/auth/login', { body: { email, password } });
      await refresh();
    },
    [refresh],
  );

  const register = useCallback<AuthState['register']>(
    async (input) => {
      // no session yet: the account becomes active via the link in the confirmation e-mail
      await api('/auth/register', { body: input });
    },
    [],
  );

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' });
    setCustomer(null);
  }, []);

  return <Ctx.Provider value={{ customer, ready, refresh, login, register, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
