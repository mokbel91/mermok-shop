import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { LOCALES, toLocale, type CustomerDto, type Locale } from '@mermok/shared';
import type { Env } from '../../config/env';
import {
  CurrentCustomer,
  CustomerOnly,
  Staff,
  type CustomerPrincipal,
} from '../../common/decorators/auth.decorators';
import { ReqLocale } from '../../common/decorators/locale.decorator';
import { parseListQuery, sendList } from '../../common/list-query';
import { PrismaService } from '../../prisma/prisma.service';
import { clearAuthCookies } from '../auth/cookies';
import { AddressDto } from '../cart/cart.dto';
import { CatalogMapper, productListInclude } from '../catalog/catalog.mapper';
import { OrdersService } from '../orders/orders.service';

class UpdateMeDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) firstName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) lastName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @ApiPropertyOptional({ enum: LOCALES }) @IsOptional() @IsIn(LOCALES) locale?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() marketingConsent?: boolean;
}

class SaveAddressDto extends AddressDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDefault?: boolean;
}

class WishlistSyncDto {
  @ApiPropertyOptional({ type: [String] }) @IsArray() @IsString({ each: true }) productIds: string[];
}

@ApiTags('customers')
@Controller('me')
@CustomerOnly()
export class MeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly mapper: CatalogMapper,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private toDto(c: { id: string; email: string; firstName: string | null; lastName: string | null; phone: string | null; locale: string; marketingConsent: boolean }): CustomerDto {
    return { id: c.id, email: c.email, firstName: c.firstName, lastName: c.lastName, phone: c.phone, locale: toLocale(c.locale), marketingConsent: c.marketingConsent };
  }

  @Get()
  async me(@CurrentCustomer() user: CustomerPrincipal) {
    return this.toDto(await this.prisma.customer.findUniqueOrThrow({ where: { id: user.id } }));
  }

  @Patch()
  async update(@CurrentCustomer() user: CustomerPrincipal, @Body() dto: UpdateMeDto) {
    return this.toDto(await this.prisma.customer.update({ where: { id: user.id }, data: dto }));
  }

  /** GDPR: delete account. Orders are kept (tax law) but detached and anonymised. */
  @Delete()
  @HttpCode(200)
  async remove(@CurrentCustomer() user: CustomerPrincipal, @Res({ passthrough: true }) res: Response) {
    await this.prisma.$transaction([
      this.prisma.orderRequest.updateMany({ where: { customerId: user.id }, data: { customerId: null } }),
      this.prisma.customer.delete({ where: { id: user.id } }),
    ]);
    clearAuthCookies(res, { COOKIE_DOMAIN: this.config.get('COOKIE_DOMAIN', { infer: true }), COOKIE_SECURE: this.config.get('COOKIE_SECURE', { infer: true }) } as Env, 'customer');
    return { ok: true };
  }

  /** GDPR: data export (Art. 20). */
  @Get('export')
  async export(@CurrentCustomer() user: CustomerPrincipal) {
    const customer = await this.prisma.customer.findUniqueOrThrow({
      where: { id: user.id },
      include: { addresses: true, wishlist: true },
    });
    const { passwordHash: _p, tokenVersion: _t, ...profile } = customer;
    return { profile, orders: await this.orders.forCustomer(user.id, user.email), exportedAt: new Date() };
  }

  @Get('orders')
  orders_(@CurrentCustomer() user: CustomerPrincipal) {
    return this.orders.forCustomer(user.id, user.email);
  }

  @Get('orders/:number')
  async order(@CurrentCustomer() user: CustomerPrincipal, @Param('number') number: string) {
    const o = await this.prisma.orderRequest.findFirstOrThrow({
      where: { number, OR: [{ customerId: user.id }, { email: user.email }] },
    });
    return this.orders.toDto(o);
  }

  // ───────── addresses ─────────

  @Get('addresses')
  addresses(@CurrentCustomer() user: CustomerPrincipal) {
    return this.prisma.address.findMany({ where: { customerId: user.id }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] });
  }

  @Post('addresses')
  async addAddress(@CurrentCustomer() user: CustomerPrincipal, @Body() dto: SaveAddressDto) {
    if (dto.isDefault) await this.prisma.address.updateMany({ where: { customerId: user.id }, data: { isDefault: false } });
    return this.prisma.address.create({ data: { ...dto, customerId: user.id } });
  }

  @Put('addresses/:id')
  async updateAddress(@CurrentCustomer() user: CustomerPrincipal, @Param('id') id: string, @Body() dto: SaveAddressDto) {
    await this.prisma.address.findFirstOrThrow({ where: { id, customerId: user.id } });
    if (dto.isDefault) await this.prisma.address.updateMany({ where: { customerId: user.id }, data: { isDefault: false } });
    return this.prisma.address.update({ where: { id }, data: dto });
  }

  @Delete('addresses/:id')
  async deleteAddress(@CurrentCustomer() user: CustomerPrincipal, @Param('id') id: string) {
    await this.prisma.address.deleteMany({ where: { id, customerId: user.id } });
    return { ok: true };
  }

  // ───────── wishlist (FR-36: local first, synced on login) ─────────

  private async wishlistDto(customerId: string, locale: Locale) {
    const items = await this.prisma.wishlistItem.findMany({
      where: { customerId, product: { status: 'PUBLISHED' } },
      orderBy: { createdAt: 'desc' },
      include: { product: { include: productListInclude } },
    });
    return items.map((i) => this.mapper.listItem(i.product, locale));
  }

  @Get('wishlist')
  wishlist(@CurrentCustomer() user: CustomerPrincipal, @ReqLocale() locale: Locale) {
    return this.wishlistDto(user.id, locale);
  }

  /** Merge the browser's local wishlist into the account and return the union. */
  @Post('wishlist/sync')
  async sync(@CurrentCustomer() user: CustomerPrincipal, @Body() dto: WishlistSyncDto, @ReqLocale() locale: Locale) {
    const existing = await this.prisma.product.findMany({ where: { id: { in: dto.productIds } }, select: { id: true } });
    await this.prisma.wishlistItem.createMany({
      data: existing.map((p) => ({ customerId: user.id, productId: p.id })),
      skipDuplicates: true,
    });
    return this.wishlistDto(user.id, locale);
  }

  @Put('wishlist/:productId')
  async addWish(@CurrentCustomer() user: CustomerPrincipal, @Param('productId') productId: string) {
    await this.prisma.wishlistItem.upsert({
      where: { customerId_productId: { customerId: user.id, productId } },
      update: {},
      create: { customerId: user.id, productId },
    });
    return { ok: true };
  }

  @Delete('wishlist/:productId')
  async removeWish(@CurrentCustomer() user: CustomerPrincipal, @Param('productId') productId: string) {
    await this.prisma.wishlistItem.deleteMany({ where: { customerId: user.id, productId } });
    return { ok: true };
  }
}

@ApiTags('admin/customers')
@Controller('admin/customers')
@Staff('ORDER_DESK')
export class AdminCustomersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['createdAt', 'email']);
    const where: Prisma.CustomerWhereInput = q.q
      ? { OR: [{ email: { contains: q.q, mode: 'insensitive' } }, { lastName: { contains: q.q, mode: 'insensitive' } }] }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        skip: q.skip,
        take: q.take,
        orderBy: q.orderBy,
        select: { id: true, email: true, firstName: true, lastName: true, locale: true, marketingConsent: true, createdAt: true, _count: { select: { orders: true } } },
      }),
      this.prisma.customer.count({ where }),
    ]);
    return sendList(res, items.map(({ _count, ...c }) => ({ ...c, orderCount: _count.orders })), total);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.prisma.customer.findUniqueOrThrow({
      where: { id },
      select: {
        id: true, email: true, firstName: true, lastName: true, phone: true, locale: true, marketingConsent: true, createdAt: true,
        addresses: true,
        orders: { orderBy: { createdAt: 'desc' }, select: { id: true, number: true, status: true, totalCents: true, createdAt: true } },
      },
    });
  }
}

