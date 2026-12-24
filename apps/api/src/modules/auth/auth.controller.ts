import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { Locale } from '@mermok/shared';
import type { Env } from '../../config/env';
import {
  AllowWithout2fa,
  CurrentCustomer,
  CurrentStaff,
  CustomerOnly,
  Staff,
  type CustomerPrincipal,
  type StaffPrincipal,
} from '../../common/decorators/auth.decorators';
import { ReqLocale } from '../../common/decorators/locale.decorator';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto, ResetConfirmDto, ResetRequestDto, TotpCodeDto, VerifyEmailDto } from './auth.dto';
import { clearAuthCookies, COOKIES, setAuthCookies } from './cookies';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private get env(): Env {
    return {
      COOKIE_DOMAIN: this.config.get('COOKIE_DOMAIN', { infer: true }),
      COOKIE_SECURE: this.config.get('COOKIE_SECURE', { infer: true }),
    } as Env;
  }

  // ───────── staff (admin dashboard) ─────────

  @Post('staff/login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async staffLogin(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { user, tokens } = await this.auth.staffLogin(dto.email, dto.password, req.ip, dto.code);
    setAuthCookies(res, this.env, 'staff', tokens);
    return { id: user.id, email: user.email, name: user.name, role: user.role, locale: user.locale };
  }

  @Post('staff/refresh')
  @HttpCode(200)
  async staffRefresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.auth.refresh('staff', req.cookies?.[COOKIES.staffRefresh]);
    setAuthCookies(res, this.env, 'staff', tokens);
    return { ok: true };
  }

  @Post('staff/logout')
  @HttpCode(200)
  staffLogout(@Res({ passthrough: true }) res: Response) {
    clearAuthCookies(res, this.env, 'staff');
    return { ok: true };
  }

  @Get('staff/me')
  @AllowWithout2fa()
  @Staff()
  staffMe(@CurrentStaff() user: StaffPrincipal) {
    return this.auth.staffMe(user.id);
  }

  // ───────── two-factor authentication (own account) ─────────

  @Post('staff/2fa/setup')
  @AllowWithout2fa()
  @HttpCode(200)
  @Staff()
  totpSetup(@CurrentStaff() user: StaffPrincipal) {
    return this.auth.totpSetup(user.id);
  }

  @Post('staff/2fa/enable')
  @AllowWithout2fa()
  @HttpCode(200)
  @Staff()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  totpEnable(@CurrentStaff() user: StaffPrincipal, @Body() dto: TotpCodeDto) {
    return this.auth.totpEnable(user.id, dto.code);
  }

  @Post('staff/2fa/disable')
  @HttpCode(200)
  @Staff()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async totpDisable(@CurrentStaff() user: StaffPrincipal, @Body() dto: TotpCodeDto, @Res({ passthrough: true }) res: Response) {
    const r = await this.auth.totpDisable(user.id, dto.code);
    clearAuthCookies(res, this.env, 'staff'); // sessions end; sign in again
    return r;
  }

  // ───────── customers (storefront) ─────────

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    if (dto.website) return { verificationSent: true }; // honeypot filled → bot; same answer, nothing stored
    return this.auth.register(dto, req.ip);
  }

  @Post('verify')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async verify(@Body() dto: VerifyEmailDto, @Res({ passthrough: true }) res: Response) {
    const { customer, tokens } = await this.auth.verifyEmail(dto.token);
    setAuthCookies(res, this.env, 'customer', tokens);
    return { id: customer.id, email: customer.email };
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { customer, tokens } = await this.auth.customerLogin(dto.email, dto.password, req.ip);
    setAuthCookies(res, this.env, 'customer', tokens);
    return { id: customer.id, email: customer.email };
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.auth.refresh('customer', req.cookies?.[COOKIES.customerRefresh]);
    setAuthCookies(res, this.env, 'customer', tokens);
    return { ok: true };
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    clearAuthCookies(res, this.env, 'customer');
    return { ok: true };
  }

  @Post('logout-all')
  @HttpCode(200)
  @CustomerOnly()
  async logoutAll(
    @CurrentCustomer() user: CustomerPrincipal,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logoutEverywhere('customer', user.id);
    clearAuthCookies(res, this.env, 'customer');
    return { ok: true };
  }

  // ───────── password reset ─────────

  @Post('reset')
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async reset(@Body() dto: ResetRequestDto, @ReqLocale() locale: Locale, @Req() req: Request) {
    await this.auth.requestReset(dto.email, dto.kind ?? 'customer', locale, req.ip);
    return { ok: true };
  }

  @Post('reset/confirm')
  @HttpCode(200)
  async resetConfirm(@Body() dto: ResetConfirmDto) {
    await this.auth.confirmReset(dto.token, dto.password);
    return { ok: true };
  }
}
