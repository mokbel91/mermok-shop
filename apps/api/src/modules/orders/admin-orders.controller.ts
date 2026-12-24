import { BadRequestException, Body, Controller, Delete, Get, Header, Param, Patch, Query, Res } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { Response } from 'express';
import { ORDER_STATUSES, ORDER_TRANSITIONS, type OrderStatus } from '@mermok/shared';
import { CurrentStaff, Staff, type StaffPrincipal } from '../../common/decorators/auth.decorators';
import { parseListQuery, sendList } from '../../common/list-query';
import { PrismaService } from '../../prisma/prisma.service';
import { OrdersService } from './orders.service';

class ChangeStatusDto {
  @ApiProperty({ enum: ORDER_STATUSES }) @IsIn(ORDER_STATUSES) status: OrderStatus;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) note?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) trackingNo?: string;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() notify?: boolean;
}

class UpdateOrderDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) internalNote?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) trackingNo?: string;
}

@ApiTags('admin/orders')
@Controller('admin/orders')
@Staff('ORDER_DESK')
export class AdminOrdersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
  ) {}

  private where(raw: Record<string, string | undefined>, q?: string): Prisma.OrderRequestWhereInput {
    const where: Prisma.OrderRequestWhereInput = {};
    if (raw.status) where.status = { in: raw.status.split(',') as OrderStatus[] };
    if (q) {
      where.OR = [
        { number: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (raw.from) where.createdAt = { gte: new Date(raw.from) };
    return where;
  }

  @Get()
  async list(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['createdAt', 'totalCents', 'number', 'status']);
    const where = this.where(q.raw, q.q);
    const [rows, total] = await Promise.all([
      this.prisma.orderRequest.findMany({ where, skip: q.skip, take: q.take, orderBy: q.orderBy }),
      this.prisma.orderRequest.count({ where }),
    ]);
    return sendList(
      res,
      rows.map((o) => ({ ...this.orders.toDto(o), internalNote: o.internalNote })),
      total,
    );
  }

  @Get('export.csv')
  @Header('content-type', 'text/csv; charset=utf-8')
  @Header('content-disposition', 'attachment; filename="mermok-orders.csv"')
  async export(@Query() query: Record<string, string>) {
    const rows = await this.prisma.orderRequest.findMany({
      where: this.where(query, query.q),
      orderBy: { createdAt: 'desc' },
    });
    return this.orders.csv(rows);
  }

  /**
   * Removes a cancelled order for good (test orders before launch). Only administrators, only status
   * CANCELLED – real orders are cancelled first, so stock has already been given back. Its messages and
   * status history go with it; a linked withdrawal stays and loses the link.
   */
  @Delete(':id')
  @Staff('ADMIN')
  async purge(@Param('id') id: string) {
    const o = await this.prisma.orderRequest.findUniqueOrThrow({ where: { id }, select: { status: true, number: true } });
    if (o.status !== 'CANCELLED') throw new BadRequestException('errors.orderNotCancelled');
    await this.prisma.orderRequest.delete({ where: { id } });
    return { id, number: o.number };
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    const o = await this.prisma.orderRequest.findUniqueOrThrow({
      where: { id },
      include: {
        events: { orderBy: { createdAt: 'asc' }, include: { user: { select: { name: true, email: true } } } },
        withdrawals: true,
        customer: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
    });
    return {
      ...this.orders.toDto(o),
      internalNote: o.internalNote,
      events: o.events,
      withdrawals: o.withdrawals,
      customer: o.customer,
      allowedTransitions: ORDER_TRANSITIONS[o.status as OrderStatus],
    };
  }

  @Patch(':id/status')
  async status(@Param('id') id: string, @Body() dto: ChangeStatusDto, @CurrentStaff() user: StaffPrincipal) {
    await this.orders.changeStatus(id, dto.status, user.id, dto);
    return this.get(id);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateOrderDto) {
    await this.prisma.orderRequest.update({ where: { id }, data: dto });
    return this.get(id);
  }
}
