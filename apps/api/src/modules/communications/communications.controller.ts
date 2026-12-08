import { Body, Controller, Get, HttpCode, Param, Post, Query, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { Response } from 'express';
import { CurrentStaff, Staff, type StaffPrincipal } from '../../common/decorators/auth.decorators';
import { parseListQuery, sendList } from '../../common/list-query';
import { CommunicationsService } from './communications.service';
import { MailImportService } from './mail-import.service';

class ReplyDto {
  @IsIn(['OUT', 'IN']) direction: 'OUT' | 'IN';
  @IsString() @MinLength(1) @MaxLength(5000) body: string;
  @IsOptional() @IsString() @MaxLength(40) inquiryId?: string;
  @IsOptional() @IsString() @MaxLength(40) withdrawalId?: string;
  @IsOptional() @IsString() @MaxLength(200) subject?: string;
}

/** Polpo Admin → Communication: all conversations, grouped by customer e-mail. */
@ApiExcludeController()
@Controller('admin/communications')
@Staff('ORDER_DESK')
export class CommunicationsController {
  constructor(
    private readonly comms: CommunicationsService,
    private readonly mailImport: MailImportService,
  ) {}

  @Get()
  async list(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, []);
    const { rows, total } = await this.comms.threads(q.q, q.skip, q.take, q.raw.open === 'true');
    return sendList(res, rows, total);
  }

  @Get('import')
  importStatus() {
    return this.mailImport.status();
  }

  @Post('import')
  @HttpCode(200)
  runImport() {
    return this.mailImport.sync();
  }

  @Get(':email')
  thread(@Param('email') email: string) {
    return this.comms.thread(email);
  }

  /** General message to the customer (optionally answering one inquiry). Order messages use /admin/orders/:id/messages. */
  @Post(':email/messages')
  reply(
    @Param('email') email: string,
    @Body() dto: ReplyDto,
    @CurrentStaff() user: StaffPrincipal,
  ) {
    return this.comms.reply(email, dto, user.id);
  }
}
