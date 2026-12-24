import type { AccessControlProvider } from '@refinedev/core';
import { authProvider } from './auth-provider';

type Role = 'ADMIN' | 'EDITOR' | 'ORDER_DESK';

/** Mirrors the API's role guards (architecture plan → Roles). ADMIN may do everything. */
const ACCESS: Record<Exclude<Role, 'ADMIN'>, string[]> = {
  EDITOR: ['dashboard', 'analytics', 'products', 'categories', 'pages', 'texts', 'faq', 'media', 'redirects'],
  ORDER_DESK: ['dashboard', 'analytics', 'communications', 'orders', 'inquiries', 'withdrawals', 'customers', 'newsletter'],
};
const ADMIN_ONLY = ['settings', 'staff', 'audit-log'];
const READ_ONLY_FOR_DESK = ['customers', 'newsletter'];

export function canAccess(role: Role | null | undefined, resource?: string, action?: string): boolean {
  if (!role) return false;
  if (role === 'ADMIN') return true;
  if (!resource) return true;
  if (resource === 'security' || resource === 'system') return true; // own 2FA settings
  if (ADMIN_ONLY.includes(resource)) return false;
  if (!ACCESS[role].includes(resource)) return false;
  if (role === 'ORDER_DESK' && READ_ONLY_FOR_DESK.includes(resource) && action && !['list', 'show'].includes(action)) {
    return false;
  }
  return true;
}

export const accessControlProvider: AccessControlProvider = {
  can: async ({ resource, action }) => {
    const role = (await authProvider.getPermissions?.()) as Role | null;
    return { can: canAccess(role, resource, action) };
  },
  options: { buttons: { enableAccessControl: true, hideIfUnauthorized: true } },
};
