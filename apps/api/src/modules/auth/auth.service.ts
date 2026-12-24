import {
  BadRequestException,
  ForbiddenException,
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
import { LoginGuardService } from '../../common/security/login-guard.service';
import { newTotpSecret, openSecret, otpauthUrl, sealSecret, verifyTotp } from '../../common/security/totp';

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
    private readonly loginGuard: LoginGuardService,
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

  async staffLogin(email: string, password: string, ip?: string, code?: string) {
    this.loginGuard.assertAllowed('staff', email, ip);
    const user = await this.prisma.staffUser.findUnique({ where: { email: email.toLowerCase() } });
    const ok = await verifyOrDummy(user?.passwordHash, password);
    if (!user || !user.active || !ok) {
      this.loginGuard.failure('staff', email, ip);
      throw new UnauthorizedException('auth.invalidCredentials');
    }
    // second factor: the 6-digit code from the authenticator app (only asked after a correct password)
    if (user.totpEnabledAt && user.totpSecret) {
      if (!code) throw new UnauthorizedException('auth.totpRequired');
      if (!verifyTotp(openSecret(user.totpSecret, this.totpKey()), code)) {
        this.loginGuard.failure('staff', email, ip);
        throw new UnauthorizedException('auth.totpInvalid');
      }
    }
    this.loginGuard.success('staff', email);
    return { user, tokens: await this.issue('staff', user.id, user.tokenVersion) };
  }

  async staffMe(id: string) {
    const u = await this.prisma.staffUser.findUniqueOrThrow({ where: { id } });
    return { id: u.id, email: u.email, name: u.name, role: u.role, locale: u.locale, twoFactor: !!u.totpEnabledAt, twoFactorRequired: this.adminNeeds2fa(u.role) };
  }

  private adminNeeds2fa(role: string) {
    return role === 'ADMIN' && this.config.get('ADMIN_2FA_REQUIRED', { infer: true });
  }

  private totpKey() {
    return this.config.get('JWT_REFRESH_SECRET', { infer: true });
  }

  /** Step 1: a new secret for the authenticator app (not active until confirmed with a code). */
  async totpSetup(id: string) {
    const u = await this.prisma.staffUser.findUniqueOrThrow({ where: { id } });
    if (u.totpEnabledAt) throw new BadRequestException('auth.totpAlreadyOn');
    const secret = newTotpSecret();
    await this.prisma.staffUser.update({ where: { id }, data: { totpSecret: sealSecret(secret, this.totpKey()) } });
    return { secret, otpauthUrl: otpauthUrl(secret, u.email) };
  }

  /** Step 2: the first code from the app switches 2FA on. */
  async totpEnable(id: string, code: string) {
    const u = await this.prisma.staffUser.findUniqueOrThrow({ where: { id } });
    if (!u.totpSecret || !verifyTotp(openSecret(u.totpSecret, this.totpKey()), code)) throw new BadRequestException('auth.totpInvalid');
    await this.prisma.staffUser.update({ where: { id }, data: { totpEnabledAt: new Date() } });
    return { twoFactor: true };
  }

  /** Switching off needs a current code (or an administrator resetting it for a lost phone). */
  async totpDisable(id: string, code?: string, byAdmin = false) {
    const u = await this.prisma.staffUser.findUniqueOrThrow({ where: { id } });
    // ADMIN accounts keep 2FA; only another admin can reset it (the account then sets it up again at next sign-in)
    if (!byAdmin && this.adminNeeds2fa(u.role)) throw new BadRequestException('auth.totpRequiredForAdmin');
    if (!byAdmin && (!u.totpSecret || !code || !verifyTotp(openSecret(u.totpSecret, this.totpKey()), code))) {
      throw new BadRequestException('auth.totpInvalid');
    }
    await this.prisma.staffUser.update({ where: { id }, data: { totpSecret: null, totpEnabledAt: null, tokenVersion: { increment: 1 } } });
    return { twoFactor: false };
  }

  // ───────── customer ─────────

  /**
   * Registration needs a confirmed e-mail address (no session until the link is clicked), so nobody
   * can open an account – and see past orders – with someone else's address. The response is the
   * same whether or not the address already has an account (no account probing).
   */
  async register(dto: RegisterDto, ip?: string) {
    const email = dto.email.toLowerCase();
    const existing = await this.prisma.customer.findUnique({ where: { email } });
    if (existing?.passwordHash && existing.emailVerifiedAt) return { verificationSent: true as const };
    const passwordHash = await AuthService.hash(dto.password);
    const data = {
      email,
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
      locale: toLocale(dto.locale),
      marketingConsent: !!dto.marketingConsent,
    };
    // A guest who ordered before gets their record upgraded once the address is confirmed (FR-27).
    const customer = existing
      ? await this.prisma.customer.update({ where: { id: existing.id }, data })
      : await this.prisma.customer.create({ data });
    await this.sendVerification(customer.id, customer.email, toLocale(dto.locale), ip);
    return { verificationSent: true as const };
  }

  /** Sends a 24-hour confirmation link (rate-limited per address and IP). */
  private async sendVerification(customerId: string, email: string, locale: Locale, ip?: string) {
    try {
      this.loginGuard.assertAllowed('verify', email, ip);
    } catch {
      return;
    }
    this.loginGuard.failure('verify', email, ip);
    const raw = randomBytes(32).toString('base64url');
    await this.prisma.emailVerificationToken.create({
      data: { customerId, tokenHash: sha256(raw), expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    });
    const base = this.config.get('WEB_URL', { infer: true });
    const path = locale === 'de' ? '/de/konto/bestaetigen' : `/${locale}/account/verify`;
    await this.notifications.send('verifyEmail', email, locale, { url: `${base}${path}?token=${raw}` });
  }

  /** Confirms the address from the e-mail link, links earlier guest orders and starts the session. */
  async verifyEmail(token: string) {
    const record = await this.prisma.emailVerificationToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!record || record.usedAt || record.expiresAt < new Date()) throw new BadRequestException('auth.verifyInvalid');
    const customer = await this.prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } });
      const c = await tx.customer.update({ where: { id: record.customerId }, data: { emailVerifiedAt: new Date() } });
      await tx.orderRequest.updateMany({ where: { email: c.email, customerId: null }, data: { customerId: c.id } });
      return c;
    });
    return { customer, tokens: await this.issue('customer', customer.id, customer.tokenVersion) };
  }

  async customerLogin(email: string, password: string, ip?: string) {
    this.loginGuard.assertAllowed('customer', email, ip);
    const c = await this.prisma.customer.findUnique({ where: { email: email.toLowerCase() } });
    const ok = await verifyOrDummy(c?.passwordHash, password);
    if (!c?.passwordHash || !ok) {
      this.loginGuard.failure('customer', email, ip);
      throw new UnauthorizedException('auth.invalidCredentials');
    }
    this.loginGuard.success('customer', email);
    if (!c.emailVerifiedAt) {
      // correct password but address not confirmed yet: send the link again and say so
      await this.sendVerification(c.id, c.email, toLocale(c.locale), ip);
      throw new ForbiddenException('auth.emailNotVerified');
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

  async requestReset(email: string, kind: 'staff' | 'customer', locale: Locale, ip?: string) {
    const normalized = email.toLowerCase();
    // at most 5 reset mails per address / 20 per IP in 15 minutes; the response stays the same either way
    try {
      this.loginGuard.assertAllowed('reset', normalized, ip);
    } catch {
      return;
    }
    this.loginGuard.failure('reset', normalized, ip);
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
      // the reset link proves the mailbox, so the address counts as confirmed too
      await this.prisma.customer.update({ where: { id: record.subjectId }, data: { ...data, emailVerifiedAt: new Date() } });
    }
    await this.prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
  }
}

// a throw-away argon2id hash, so a login for an unknown e-mail takes as long as a real one (no account probing by timing)
let dummyHash: Promise<string> | undefined;
async function verifyOrDummy(hash: string | null | undefined, password: string) {
  try {
    if (!hash) {
      dummyHash ??= argon2.hash(randomBytes(16).toString('hex'), { type: argon2.argon2id });
      await argon2.verify(await dummyHash, password);
      return false;
    }
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}
