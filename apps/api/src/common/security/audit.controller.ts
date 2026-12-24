import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Staff } from '../decorators/auth.decorators';
import { parseListQuery, sendList } from '../list-query';
import { PrismaService } from '../../prisma/prisma.service';

/** Read-only audit log for administrators. */
@ApiTags('admin/audit')
@Controller('admin/audit-log')
@Staff('ADMIN')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['createdAt']);
    const where = q.q
      ? { OR: [{ staffEmail: { contains: q.q, mode: 'insensitive' as const } }, { path: { contains: q.q, mode: 'insensitive' as const } }] }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, skip: q.skip, take: q.take, orderBy: { createdAt: 'desc' } }),
      this.prisma.auditLog.count({ where }),
    ]);
    return sendList(res, rows, total);
  }
}
