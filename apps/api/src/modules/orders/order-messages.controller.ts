import { BadGatewayException, Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { toLocale } from '@mermok/shared';
import { CurrentStaff, Staff, type StaffPrincipal } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MESSAGE_SELECT } from '../communications/message-select';

class AddMessageDto {
  @IsIn(['OUT', 'IN']) direction: 'OUT' | 'IN';
  @IsString() @MinLength(1) @MaxLength(5000) body: string;
}

/**
 * Staff can ask the customer something about an order request before sending payment details:
 * OUT messages are e-mailed to the customer (replies go to the shop inbox), IN records the customer's answer.
 */
@ApiExcludeController()
@Controller('admin/orders/:id/messages')
@Staff('ORDER_DESK')
export class OrderMessagesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Get()
  list(@Param('id') id: string) {
    return this.prisma.orderMessage.findMany({
      where: { orderId: id },
      orderBy: { createdAt: 'asc' },
      select: MESSAGE_SELECT,
    });
  }

  @Post()
  async add(@Param('id') id: string, @Body() dto: AddMessageDto, @CurrentStaff() user: StaffPrincipal) {
    const order = await this.prisma.orderRequest.findUnique({
      where: { id },
      select: { id: true, number: true, email: true, locale: true, shippingAddress: true },
    });
    if (!order) throw new NotFoundException();
    const body = dto.body.trim();
    let externalId: string | undefined;
    if (dto.direction === 'OUT') {
      externalId = this.notifications.newMessageId();
      const lastIn = await this.prisma.orderMessage.findFirst({
        where: { orderId: id, direction: 'IN', externalId: { not: null } },
        orderBy: { createdAt: 'desc' },
        select: { externalId: true },
      });
      const firstName = (order.shippingAddress as { firstName?: string } | null)?.firstName;
      try {
        await this.notifications.send(
          'orderMessage',
          order.email,
          toLocale(order.locale),
          { number: order.number, customerName: firstName, message: body },
          // always the order's own customer address (never a header from an incoming mail)
          { replyTo: this.notifications.shopInbox, immediate: true, messageId: externalId, inReplyTo: lastIn?.externalId ?? undefined },
        );
      } catch (e) {
        // nothing is stored: the staff member sees the real reason and can try again
        throw new BadGatewayException(`Email could not be sent: ${(e as Error).message}`);
      }
    }
    const msg = await this.prisma.orderMessage.create({
      data: { orderId: id, email: order.email.toLowerCase(), direction: dto.direction, body, userId: user.id, externalId },
      select: MESSAGE_SELECT,
    });
    return msg;
  }
}
