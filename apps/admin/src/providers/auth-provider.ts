import type { AuthProvider } from '@refinedev/core';
import { http, type ApiHttpError } from './http';

export interface StaffIdentity {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'EDITOR' | 'ORDER_DESK';
  locale: 'de' | 'en' | 'ar';
  twoFactor?: boolean;
  /** ADMIN accounts must use two-factor sign-in; until it is on, only the security page works */
  twoFactorRequired?: boolean;
}

let cached: StaffIdentity | null = null;

async function me(): Promise<StaffIdentity | null> {
  try {
    cached = (await http<StaffIdentity>('/auth/staff/me')).data;
    return cached;
  } catch (e) {
    if ((e as ApiHttpError).statusCode === 401) {
      // access token expired → try refresh once
      try {
        await http('/auth/staff/refresh', { method: 'POST' });
        cached = (await http<StaffIdentity>('/auth/staff/me')).data;
        return cached;
      } catch {
        /* fall through */
      }
    }
    cached = null;
    return null;
  }
}

export const authProvider: AuthProvider = {
  login: async ({ email, password, code }) => {
    try {
      await http<StaffIdentity>('/auth/staff/login', { body: { email, password, ...(code ? { code } : {}) } });
      cached = null; // load the full profile (incl. the 2FA requirement) from /auth/staff/me
      return { success: true, redirectTo: '/' };
    } catch (e) {
      const err = e as ApiHttpError;
      // "totpRequired" tells the login page to show the authenticator-code field
      const name = err.body?.code === 'auth.totpRequired' ? 'totpRequired' : 'Login';
      return { success: false, error: { name, message: err.message } };
    }
  },
  logout: async () => {
    await http('/auth/staff/logout', { method: 'POST' }).catch(() => undefined);
    cached = null;
    return { success: true, redirectTo: '/login' };
  },
  check: async () => {
    const user = cached ?? (await me());
    return user ? { authenticated: true } : { authenticated: false, redirectTo: '/login', logout: true };
  },
  getIdentity: async () => cached ?? (await me()),
  getPermissions: async () => (cached ?? (await me()))?.role ?? null,
  onError: async (error) => {
    if ((error as ApiHttpError)?.statusCode === 401) return { logout: true, redirectTo: '/login' };
    if ((error as ApiHttpError)?.body?.code === 'auth.totpSetupRequired') return { redirectTo: '/security' };
    return { error };
  },
  forgotPassword: async ({ email }) => {
    await http('/auth/reset', { body: { email, kind: 'staff' } }).catch(() => undefined);
    return { success: true, successNotification: { message: 'OK', description: '✓' } };
  },
  updatePassword: async ({ password }) => {
    const token = new URLSearchParams(window.location.search).get('token') ?? '';
    try {
      await http('/auth/reset/confirm', { body: { token, password } });
      return { success: true, redirectTo: '/login' };
    } catch (e) {
      return { success: false, error: { name: 'Reset', message: (e as ApiHttpError).message } };
    }
  },
};

export function cachedIdentity() {
  return cached;
}
