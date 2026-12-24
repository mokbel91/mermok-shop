import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import type { Env } from '../../config/env';
import type { CustomerPrincipal, StaffPrincipal } from '../../common/decorators/auth.decorators';
import { COOKIES, tokenFrom } from './cookies';

export interface AccessPayload {
  sub: string;
  kind: 'staff' | 'customer';
  ver: number;
}

@Injectable()
export class StaffJwtStrategy extends PassportStrategy(Strategy, 'staff-jwt') {
  private readonly require2fa: boolean;

  constructor(
    config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: (req: Request) => tokenFrom(req, COOKIES.staffAccess),
      secretOrKey: config.get('JWT_ACCESS_SECRET', { infer: true }),
      ignoreExpiration: false,
    });
    this.require2fa = config.get('ADMIN_2FA_REQUIRED', { infer: true });
  }

  async validate(payload: AccessPayload): Promise<StaffPrincipal> {
    if (payload.kind !== 'staff') throw new UnauthorizedException();
    const user = await this.prisma.staffUser.findUnique({ where: { id: payload.sub } });
    if (!user || !user.active || user.tokenVersion !== payload.ver) throw new UnauthorizedException();
    return { kind: 'staff', id: user.id, email: user.email, role: user.role, needs2fa: this.require2fa && user.role === 'ADMIN' && !user.totpEnabledAt };
  }
}

@Injectable()
export class CustomerJwtStrategy extends PassportStrategy(Strategy, 'customer-jwt') {
  constructor(
    config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: (req: Request) => tokenFrom(req, COOKIES.customerAccess),
      secretOrKey: config.get('JWT_ACCESS_SECRET', { infer: true }),
      ignoreExpiration: false,
    });
  }

  async validate(payload: AccessPayload): Promise<CustomerPrincipal> {
    if (payload.kind !== 'customer') throw new UnauthorizedException();
    const user = await this.prisma.customer.findUnique({ where: { id: payload.sub } });
    if (!user || user.tokenVersion !== payload.ver) throw new UnauthorizedException();
    return { kind: 'customer', id: user.id, email: user.email };
  }
}
