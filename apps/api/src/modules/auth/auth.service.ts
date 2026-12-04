import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { toLocale, type Locale } from '@mermok/shared';
import { PrismaService } from '../../prisma/prisma.service';
import type { Env } from '../../config/env';
import { NotificationsService } from '../notifications/notifications.service';
import type { RegisterDto } from './auth.dto';

interface RefreshPayload {
  sub: string;
  kind: 'staff' | 'customer';
  ver: number;
  typ: 'refresh';
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly notifications: NotificationsService,
  ) {}

  static hash(password: string) {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  private async issue(kind: 'staff' | 'customer', sub: string, ver: number) {
    const accessToken = await this.jwt.signAsync(
      { sub, kind, ver },
      {
        secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
        expiresIn: this.config.get('JWT_ACCESS_TTL', { infer: true }),
      },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub, kind, ver, typ: 'refresh' },
      {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
        expiresIn: this.config.get('JWT_REFRESH_TTL', { infer: true }),
      },
    );
    return { accessToken, refreshToken };
  }

  // ───────── staff ─────────

  async staffLogin(email: string, password: string) {
    const user = await this.prisma.staffUser.findUnique({ where: { email: email.toLowerCase() } });
    if (!user || !user.active || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('auth.invalidCredentials');
    }
    return { user, tokens: await this.issue('staff', user.id, user.tokenVersion) };
  }

  async staffMe(id: string) {
    const u = await this.prisma.staffUser.findUniqueOrThrow({ where: { id } });
    return { id: u.id, email: u.email, name: u.name, role: u.role, locale: u.locale };
  }

  // ───────── customer ─────────

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase();
    const existing = await this.prisma.customer.findUnique({ where: { email } });
    if (existing?.passwordHash) throw new ConflictException('auth.emailTaken');
    const passwordHash = await AuthService.hash(dto.password);
    const data = {
      email,
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
      locale: toLocale(dto.locale),
      marketingConsent: !!dto.marketingConsent,
    };
    // A guest who ordered before gets their record upgraded to an account (FR-27).
    const customer = existing
      ? await this.prisma.customer.update({ where: { id: existing.id }, data })
      : await this.prisma.customer.create({ data });
    await this.prisma.orderRequest.updateMany({
      where: { email, customerId: null },
      data: { customerId: customer.id },
    });
    return { customer, tokens: await this.issue('customer', customer.id, customer.tokenVersion) };
  }

  async customerLogin(email: string, password: string) {
    const c = await this.prisma.customer.findUnique({ where: { email: email.toLowerCase() } });
    if (!c?.passwordHash || !(await argon2.verify(c.passwordHash, password))) {
      throw new UnauthorizedException('auth.invalidCredentials');
    }
    return { customer: c, tokens: await this.issue('customer', c.id, c.tokenVersion) };
  }

  // ───────── shared ─────────

  async refresh(kind: 'staff' | 'customer', token: string | undefined) {
    if (!token) throw new UnauthorizedException();
    let payload: RefreshPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshPayload>(token, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      });
    } catch {
      throw new UnauthorizedException();
    }
    if (payload.typ !== 'refresh' || payload.kind !== kind) throw new UnauthorizedException();
    const subject =
      kind === 'staff'
        ? await this.prisma.staffUser.findUnique({ where: { id: payload.sub } })
        : await this.prisma.customer.findUnique({ where: { id: payload.sub } });
    if (!subject || subject.tokenVersion !== payload.ver) throw new UnauthorizedException();
    if ('active' in subject && !subject.active) throw new UnauthorizedException();
    return this.issue(kind, subject.id, subject.tokenVersion);
  }

  /** Revokes all sessions of the subject. */
  async logoutEverywhere(kind: 'staff' | 'customer', id: string) {
    if (kind === 'staff') {
      await this.prisma.staffUser.update({ where: { id }, data: { tokenVersion: { increment: 1 } } });
    } else {
      await this.prisma.customer.update({ where: { id }, data: { tokenVersion: { increment: 1 } } });
    }
  }

  async requestReset(email: string, kind: 'staff' | 'customer', locale: Locale) {
    const normalized = email.toLowerCase();
    const subject =
      kind === 'staff'
        ? await this.prisma.staffUser.findUnique({ where: { email: normalized } })
        : await this.prisma.customer.findUnique({ where: { email: normalized } });
    // Always succeed to avoid account enumeration.
    if (!subject) return;
    const raw = randomBytes(32).toString('base64url');
    await this.prisma.passwordResetToken.create({
      data: {
        subjectType: kind === 'staff' ? 'STAFF' : 'CUSTOMER',
        subjectId: subject.id,
        tokenHash: sha256(raw),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const base =
      kind === 'staff'
        ? this.config.get('ADMIN_URL', { infer: true })
        : this.config.get('WEB_URL', { infer: true });
    const path = kind === 'staff' ? '/reset-password' : locale === 'de' ? '/de/konto/passwort' : `/${locale}/account/password`;
    await this.notifications.send('passwordReset', normalized, locale, {
      url: `${base}${path}?token=${raw}`,
    });
  }

  async confirmReset(token: string, password: string) {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(token) },
    });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('auth.resetInvalid');
    }
    const passwordHash = await AuthService.hash(password);
    const data = { passwordHash, tokenVersion: { increment: 1 } };
    if (record.subjectType === 'STAFF') {
      await this.prisma.staffUser.update({ where: { id: record.subjectId }, data });
    } else {
      await this.prisma.customer.update({ where: { id: record.subjectId }, data });
    }
    await this.prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
  }
}
