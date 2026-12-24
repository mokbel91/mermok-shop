import { applyDecorators, createParamDecorator, ExecutionContext, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiCookieAuth } from '@nestjs/swagger';
import type { StaffRole } from '@prisma/client';
import { CustomerAuthGuard, OptionalCustomerGuard, StaffAuthGuard } from '../guards/auth.guards';
import { RolesGuard } from '../guards/roles.guard';

export const ROLES_KEY = 'roles';
export const SETUP_2FA_KEY = 'allowWithout2fa';

/** Reachable for an ADMIN who has not set up 2FA yet (own profile, 2FA setup, logout) – everything else is blocked. */
export const AllowWithout2fa = () => SetMetadata(SETUP_2FA_KEY, true);

export interface StaffPrincipal {
  kind: 'staff';
  id: string;
  email: string;
  role: StaffRole;
  /** ADMIN without two-factor authentication: may only set it up (see RolesGuard) */
  needs2fa?: boolean;
}

export interface CustomerPrincipal {
  kind: 'customer';
  id: string;
  email: string;
}

/**
 * Protect a staff endpoint. With no roles, any active staff member may call it.
 * ADMIN always passes.
 */
export function Staff(...roles: StaffRole[]) {
  return applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    UseGuards(StaffAuthGuard, RolesGuard),
    ApiCookieAuth('mka_at'),
  );
}

export function CustomerOnly() {
  return applyDecorators(UseGuards(CustomerAuthGuard), ApiCookieAuth('mk_at'));
}

export function OptionalCustomer() {
  return applyDecorators(UseGuards(OptionalCustomerGuard));
}

export const CurrentStaff = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): StaffPrincipal => ctx.switchToHttp().getRequest().user,
);

export const CurrentCustomer = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): CustomerPrincipal | undefined => {
    const user = ctx.switchToHttp().getRequest().user;
    return user && user.kind === 'customer' ? user : undefined;
  },
);
