import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { StaffRole } from '@prisma/client';
import { ROLES_KEY, SETUP_2FA_KEY, type StaffPrincipal } from '../decorators/auth.decorators';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles =
      this.reflector.getAllAndOverride<StaffRole[]>(ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    const user = context.switchToHttp().getRequest().user as StaffPrincipal | undefined;
    if (!user || user.kind !== 'staff') throw new ForbiddenException();
    // two-factor authentication is mandatory for ADMIN accounts: until it is on, only the setup is reachable
    if (user.needs2fa && !this.reflector.getAllAndOverride<boolean>(SETUP_2FA_KEY, [context.getHandler(), context.getClass()])) {
      throw new ForbiddenException('auth.totpSetupRequired');
    }
    if (user.role === 'ADMIN' || roles.length === 0) return true;
    if (!roles.includes(user.role)) throw new ForbiddenException('Insufficient role');
    return true;
  }
}
