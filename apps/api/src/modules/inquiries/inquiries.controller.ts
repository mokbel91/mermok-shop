import { BadGatewayException, BadRequestException, Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import type { InquiryStatus, InquiryTopic, Prisma } from '@prisma/client';
import type { Response } from 'express';
import { toLocale } from '@mermok/shared';
import { CurrentStaff, Staff, type StaffPrincipal } from '../../common/decorators/auth.decorators';
import { parseListQuery, sendList } from '../../common/list-query';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InquiryDto, NewsletterDto, WithdrawalDto } from './inquiries.dto';
import { NewsletterService } from './newsletter.service';
import { MESSAGE_SELECT } from '../communications/message-select';

class WithdrawalMessageDto {
  @IsString() @MinLength(1) @MaxLength(5000) message: string;
}

@ApiTags('inquiries')
@Controller()
export class InquiriesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly newsletter: NewsletterService,
  ) {}

  /** Contact / custom request form (FR-11, FR-40). */
  @Post('inquiries')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async inquiry(@Body() dto: InquiryDto) {
    if (dto.website) throw new BadRequestException('errors.spam');
    const locale = toLocale(dto.locale);
    const inquiry = await this.prisma.inquiry.create({
      data: {
        topic: (dto.topic ?? 'GENERAL') as InquiryTopic,
        name: dto.name,
        email: dto.email.toLowerCase(),
        productId: dto.productId || null,
        orderNumber: dto.orderNumber || null,
        message: dto.message,
        locale,
        // first message of the inquiry's conversation in Polpo Admin → Communication
        messages: {
          create: {
            email: dto.email.toLowerCase(),
            direction: 'IN',
            source: 'WEBSITE',
            subject: dto.topic ?? 'GENERAL',
            body: `${dto.message}${dto.orderNumber ? `\n\nBestellung: ${dto.orderNumber}` : ''}`,
          },
        },
      },
    });

    await this.notifications.send('inquiryReceived', inquiry.email, locale, {
      name: inquiry.name,
    });

    await this.notifications.send(
      'inquiryNewShop',
      this.notifications.shopInbox,
      'de',
      {
        name: inquiry.name,
        email: inquiry.email,
        topic: inquiry.topic,
        message: `${inquiry.message}${inquiry.orderNumber ? `\n\nBestellung: ${inquiry.orderNumber}` : ''}`,
      },
      { replyTo: inquiry.email },
    );

    return { id: inquiry.id, ok: true };
  }

  /**
   * "Vertrag widerrufen" (§356a BGB): always accepted and receipted with a timestamp,
   * even if the order number cannot be matched – staff resolve it manually.
   */
  @Post('withdrawals')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async withdrawal(@Body() dto: WithdrawalDto) {
    if (dto.website) throw new BadRequestException('errors.spam');
    const locale = toLocale(dto.locale);
    const email = dto.email.toLowerCase();
    const orderNumber = dto.orderNumber.trim().toUpperCase();
    const order = await this.prisma.orderRequest.findFirst({
      where: { number: orderNumber, email },
    });

    const w = await this.prisma.withdrawal.create({
      data: {
        orderId: order?.id,
        orderNumber,
        email,
        name: dto.name,
        items: dto.items || null,
        reason: dto.reason || null,
        locale,
      },
    });

    const data = {
      orderNumber,
      receivedAt: w.receivedAt.toISOString(),
      items: w.items,
      name: w.name,
      email,
      reason: w.reason,
    };

    await this.prisma.orderMessage.create({
      data: {
        orderId: order?.id,
        email,
        direction: 'IN',
        source: 'WEBSITE',
        subject: `Widerruf ${orderNumber}`,
        body: [`Widerruf ${orderNumber}`, w.items && `Artikel: ${w.items}`, w.reason && `Grund: ${w.reason}`].filter(Boolean).join('\n'),
      },
    });

    await this.notifications.send('withdrawalReceipt', email, locale, data);
    await this.notifications.send('withdrawalNewShop', this.notifications.shopInbox, 'de', data, { replyTo: email });

    await this.prisma.withdrawal.update({
      where: { id: w.id },
      data: { receiptSentAt: new Date() },
    });

    return { id: w.id, receivedAt: w.receivedAt, orderMatched: !!order };
  }

  @Post('newsletter')
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async subscribe(@Body() dto: NewsletterDto) {
    if (dto.website) throw new BadRequestException('errors.spam');
    await this.newsletter.subscribe(dto.email, toLocale(dto.locale));
    return { ok: true };
  }

  @Post('newsletter/confirm')
  @HttpCode(200)
  confirm(@Body('token') token: string) {
    return this.newsletter.confirm(token ?? '');
  }

  @Post('newsletter/unsubscribe')
  @HttpCode(200)
  unsubscribe(@Body('token') token: string) {
    return this.newsletter.unsubscribe(token ?? '');
  }

 
}

@ApiTags('admin/inquiries')
@Controller('admin')
@Staff('ORDER_DESK')
export class AdminInquiriesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Write to the customer who withdrew (return instructions, questions). Reply-To is the shop mailbox. */
  @ApiExcludeEndpoint()
  @Post('withdrawals/:id/message')
  async messageWithdrawal(@Param('id') id: string, @Body() dto: WithdrawalMessageDto, @CurrentStaff() user: StaffPrincipal) {
    const w = await this.prisma.withdrawal.findUniqueOrThrow({ where: { id } });
    const message = dto.message.trim();
    try {
      await this.notifications.send(
        'orderMessage',
        w.email,
        toLocale(w.locale),
        { number: w.orderNumber, customerName: w.name.trim().split(/\s+/)[0], message },
        { replyTo: this.notifications.shopInbox, immediate: true },
      );
    } catch (e) {
      throw new BadGatewayException(`Email could not be sent: ${(e as Error).message}`);
    }
    await this.prisma.orderMessage.create({
      data: { orderId: w.orderId, email: w.email.toLowerCase(), direction: 'OUT', subject: `Widerruf ${w.orderNumber}`, body: message, userId: user.id },
    });
    return { ok: true };
  }

  @Get('inquiries')
  async inquiries(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['createdAt', 'status', 'topic']);
    const where: Prisma.InquiryWhereInput = {};
    if (q.raw.status) where.status = q.raw.status as InquiryStatus;
    if (q.raw.topic) where.topic = q.raw.topic as InquiryTopic;
    if (q.q) {
      where.OR = [
        { email: { contains: q.q, mode: 'insensitive' } },
        { name: { contains: q.q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.inquiry.findMany({
        where,
        skip: q.skip,
        take: q.take,
        orderBy: q.orderBy,
      }),
      this.prisma.inquiry.count({ where }),
    ]);

    return sendList(res, items, total);
  }

  @Get('inquiries/:id')
  inquiry(@Param('id') id: string) {
    return this.prisma.inquiry.findUniqueOrThrow({
      where: { id },
      include: { messages: { orderBy: { createdAt: 'asc' }, select: MESSAGE_SELECT } },
    });
  }

  @Patch('inquiries/:id')
  updateInquiry(@Param('id') id: string, @Body() body: { status: InquiryStatus }) {
    return this.prisma.inquiry.update({ where: { id }, data: { status: body.status } });
  }

  @Get('withdrawals')
  async withdrawals(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['receivedAt'], { receivedAt: 'desc' });
    const where: Prisma.WithdrawalWhereInput = q.q
      ? {
          OR: [
            { orderNumber: { contains: q.q, mode: 'insensitive' } },
            { email: { contains: q.q, mode: 'insensitive' } },
          ],
        }
      : {};

    if (q.raw.open === 'true') where.processedAt = null;

    const [items, total] = await Promise.all([
      this.prisma.withdrawal.findMany({
        where,
        skip: q.skip,
        take: q.take,
        orderBy: q.orderBy,
        include: { order: { select: { id: true, status: true } } },
      }),
      this.prisma.withdrawal.count({ where }),
    ]);

    return sendList(res, items, total);
  }

  @Get('withdrawals/:id')
  withdrawal(@Param('id') id: string) {
    return this.prisma.withdrawal.findUniqueOrThrow({
      where: { id },
      include: { order: true },
    });
  }

  @Patch('withdrawals/:id')
  processWithdrawal(@Param('id') id: string, @Body() body: { processed: boolean }) {
    return this.prisma.withdrawal.update({
      where: { id },
      data: { processedAt: body.processed ? new Date() : null },
    });
  }

  @Get('newsletter')
  async subscribers(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['createdAt']);
    const [items, total] = await Promise.all([
      this.prisma.newsletterSubscriber.findMany({
        skip: q.skip,
        take: q.take,
        orderBy: q.orderBy,
        select: {
          id: true,
          email: true,
          locale: true,
          confirmedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.newsletterSubscriber.count(),
    ]);

    return sendList(res, items, total);
  }
}