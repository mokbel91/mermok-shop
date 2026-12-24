import { Body, Controller, Header, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { LoginGuardService } from '../../common/security/login-guard.service';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { toLocale } from '@mermok/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

class OrderStatusDto {
  @IsString() @MinLength(5) @MaxLength(40) orderNumber: string;
  @IsEmail() @MaxLength(200) email: string;
  @IsString() @MaxLength(5) locale: string;
}

/**
 * "Where is my order?": order number + the e-mail used for the order. The status is shown and
 * also e-mailed; a wrong combination reveals nothing.
 */
@ApiExcludeController()
@Controller('orders')
export class OrderStatusController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly guard: LoginGuardService,
  ) {}

  @Post('status')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async status(@Body() dto: OrderStatusDto, @Req() req: Request) {
    const email = dto.email.trim().toLowerCase();
    const number = dto.orderNumber.trim().toUpperCase();
    // guessing protection: 5 wrong tries per order number / 20 per IP → progressive lock
    this.guard.assertAllowed('orderStatus', number, req.ip);
    const order = await this.prisma.orderRequest.findFirst({
      where: { number, email: { equals: email, mode: 'insensitive' } },
      select: { number: true, email: true, status: true, trackingNo: true },
    });
    if (!order) {
      this.guard.failure('orderStatus', number, req.ip);
      return { found: false };
    }
    await this.notifications.send('orderStatus', order.email, toLocale(dto.locale), {
      number: order.number,
      status: order.status,
      trackingNo: order.trackingNo,
    });
    return { found: true, number: order.number, status: order.status, trackingNo: order.trackingNo ?? null };
  }
}
