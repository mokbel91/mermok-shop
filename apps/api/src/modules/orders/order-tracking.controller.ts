import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Public order-status lookup by order number. Returns status, dates and the parcel
 * tracking number only – never name, address, e-mail or items.
 */
@ApiTags('orders')
@Controller('orders')
export class OrderTrackingController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('track/:number')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async track(@Param('number') number: string) {
    const o = await this.prisma.orderRequest.findUnique({
      where: { number: number.trim().toUpperCase() },
      select: {
        number: true,
        status: true,
        createdAt: true,
        trackingNo: true,
        events: { orderBy: { createdAt: 'asc' }, select: { toStatus: true, createdAt: true } },
      },
    });
    if (!o) throw new NotFoundException('errors.notFound');
    return {
      number: o.number,
      status: o.status,
      createdAt: o.createdAt.toISOString(),
      trackingNo: o.trackingNo,
      events: o.events.map((e) => ({ status: e.toStatus, at: e.createdAt.toISOString() })),
    };
  }
}
