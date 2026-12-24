import { Body, Controller, Get, HttpCode, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import type { Request } from 'express';
import { Staff } from '../../common/decorators/auth.decorators';
import { AnalyticsService, type AnalyticsEventType } from './analytics.service';

class AnalyticsEventDto {
  @IsIn(['view', 'click', 'cart']) type!: AnalyticsEventType;
  @IsString() @MaxLength(64) productId!: string;
}

class AnalyticsRangeDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(366) days?: number;
}

/**
 * Product demand (FR: which pieces are looked at, clicked and put into the cart).
 * Counts per product and day only – no cookie, no IP address and no visitor ID is stored.
 */
@ApiTags('analytics')
@Controller()
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Post('analytics/event')
  @HttpCode(204)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async event(@Body() dto: AnalyticsEventDto, @Req() req: Request) {
    await this.analytics.record(dto.type, dto.productId, req.headers);
  }

  @Get('admin/analytics/products')
  @Staff()
  products(@Query() q: AnalyticsRangeDto) {
    return this.analytics.ranking(q.days ?? 30);
  }
}
