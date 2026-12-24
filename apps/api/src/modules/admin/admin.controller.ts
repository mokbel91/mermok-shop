import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { Response } from 'express';
import { LOCALES, STAFF_ROLES } from '@mermok/shared';
import { CurrentStaff, Staff, type StaffPrincipal } from '../../common/decorators/auth.decorators';
import { parseListQuery, sendList } from '../../common/list-query';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { IsAcceptablePassword } from '../../common/security/password-policy';
import { LOW_STOCK } from '../catalog/catalog.mapper';

class StaffInputDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(80) name: string;
  @ApiProperty({ enum: STAFF_ROLES }) @IsIn(STAFF_ROLES) role: 'ADMIN' | 'EDITOR' | 'ORDER_DESK';
  @ApiPropertyOptional({ enum: LOCALES }) @IsOptional() @IsIn(LOCALES) locale?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @IsAcceptablePassword() password?: string;
}

const staffSelect = { id: true, email: true, name: true, role: true, locale: true, active: true, totpEnabledAt: true, createdAt: true };

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  /** Start page of the dashboard. */
  @Get('dashboard')
  @Staff()
  async dashboard() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const threeDaysAgo = new Date(Date.now() - 3 * 86_400_000);
    const [newToday, newOpen, awaitingLong, lowStock, untranslated, openInquiries, openWithdrawals, byStatus] =
      await Promise.all([
        this.prisma.orderRequest.count({ where: { createdAt: { gte: startOfDay } } }),
        this.prisma.orderRequest.findMany({ where: { status: 'NEW' }, orderBy: { createdAt: 'desc' }, take: 10 }),
        this.prisma.orderRequest.findMany({
          where: { status: 'AWAITING_PAYMENT', updatedAt: { lt: threeDaysAgo } },
          orderBy: { updatedAt: 'asc' },
          take: 10,
        }),
        this.prisma.product.findMany({
          where: { status: 'PUBLISHED', stock: { lte: LOW_STOCK } },
          select: { id: true, sku: true, stock: true, translations: { where: { locale: 'de' }, select: { name: true } } },
          orderBy: { stock: 'asc' },
        }),
        this.prisma.product.findMany({
          where: {
            status: { not: 'ARCHIVED' },
            OR: [
              { translations: { none: { locale: 'en' } } },
              { translations: { none: { locale: 'ar' } } },
              { translations: { some: { isDraft: true } } },
            ],
          },
          select: { id: true, sku: true, translations: { select: { locale: true, name: true, isDraft: true } } },
        }),
        this.prisma.inquiry.count({ where: { status: 'OPEN' } }),
        this.prisma.withdrawal.count({ where: { processedAt: null } }),
        this.prisma.orderRequest.groupBy({ by: ['status'], _count: true }),
      ]);
    return {
      newToday,
      newOpen: newOpen.map((o) => ({ id: o.id, number: o.number, email: o.email, totalCents: o.totalCents, createdAt: o.createdAt })),
      awaitingPaymentOver3Days: awaitingLong.map((o) => ({ id: o.id, number: o.number, email: o.email, totalCents: o.totalCents, updatedAt: o.updatedAt })),
      lowStock: lowStock.map((p) => ({ id: p.id, sku: p.sku, stock: p.stock, name: p.translations[0]?.name ?? p.sku })),
      untranslated: untranslated.map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.translations.find((t) => t.locale === 'de')?.name ?? p.sku,
        missing: (['en', 'ar'] as const).filter((l) => !p.translations.some((t) => t.locale === l && !t.isDraft)),
      })),
      openInquiries,
      openWithdrawals,
      ordersByStatus: Object.fromEntries(byStatus.map((b) => [b.status, b._count])),
    };
  }

  // ───────── staff users (admin only) ─────────

  @Get('staff')
  @Staff('ADMIN')
  async staff(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['createdAt', 'email', 'role'], { createdAt: 'asc' });
    const [items, total] = await Promise.all([
      this.prisma.staffUser.findMany({ skip: q.skip, take: q.take, orderBy: q.orderBy, select: staffSelect }),
      this.prisma.staffUser.count(),
    ]);
    return sendList(res, items, total);
  }

  @Get('staff/:id')
  @Staff('ADMIN')
  staffUser(@Param('id') id: string) {
    return this.prisma.staffUser.findUniqueOrThrow({ where: { id }, select: staffSelect });
  }

  @Post('staff')
  @Staff('ADMIN')
  async createStaff(@Body() dto: StaffInputDto) {
    if (!dto.password) throw new BadRequestException('password required (min. 10 characters)');
    return this.prisma.staffUser.create({
      data: {
        email: dto.email.toLowerCase(),
        name: dto.name,
        role: dto.role,
        locale: dto.locale ?? 'de',
        active: dto.active ?? true,
        passwordHash: await AuthService.hash(dto.password),
      },
      select: staffSelect,
    });
  }

  @Patch('staff/:id')
  @Staff('ADMIN')
  async updateStaff(@Param('id') id: string, @Body() dto: StaffInputDto, @CurrentStaff() me: StaffPrincipal) {
    if (id === me.id && (dto.role !== 'ADMIN' || dto.active === false)) {
      throw new BadRequestException('You cannot demote or deactivate yourself');
    }
    return this.prisma.staffUser.update({
      where: { id },
      data: {
        email: dto.email.toLowerCase(),
        name: dto.name,
        role: dto.role,
        locale: dto.locale,
        active: dto.active,
        ...(dto.password
          ? { passwordHash: await AuthService.hash(dto.password), tokenVersion: { increment: 1 } }
          : {}),
        ...(dto.active === false ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: staffSelect,
    });
  }

  /** Lost phone: an administrator switches the colleague's 2FA off; they set it up again after signing in. */
  @Post('staff/:id/reset-2fa')
  @Staff('ADMIN')
  async resetTwoFactor(@Param('id') id: string) {
    await this.prisma.staffUser.update({ where: { id }, data: { totpSecret: null, totpEnabledAt: null, tokenVersion: { increment: 1 } } });
    return { ok: true };
  }

  @Delete('staff/:id')
  @Staff('ADMIN')
  async deleteStaff(@Param('id') id: string, @CurrentStaff() me: StaffPrincipal) {
    if (id === me.id) throw new BadRequestException('You cannot delete yourself');
    await this.prisma.staffUser.delete({ where: { id } });
    return { id };
  }

  /** Lets a staff member change their own UI language. */
  @Patch('me')
  @Staff()
  updateMe(@CurrentStaff() me: StaffPrincipal, @Body() body: { locale?: string; name?: string }) {
    return this.prisma.staffUser.update({
      where: { id: me.id },
      data: {
        locale: body.locale && (LOCALES as readonly string[]).includes(body.locale) ? body.locale : undefined,
        name: body.name,
      },
      select: staffSelect,
    });
  }
}
