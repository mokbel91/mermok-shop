import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Staff } from '../../common/decorators/auth.decorators';
import { parseListQuery, sendList } from '../../common/list-query';
import { PrismaService } from '../../prisma/prisma.service';
import { MediaService } from './media.service';

@ApiTags('admin/media')
@Controller('admin/media')
@Staff('EDITOR')
export class MediaController {
  constructor(
    private readonly media: MediaService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async list(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['createdAt']);
    const [items, total] = await Promise.all([
      this.prisma.media.findMany({ skip: q.skip, take: q.take, orderBy: q.orderBy, include: { translations: true } }),
      this.prisma.media.count(),
    ]);
    return sendList(res, items.map((m) => this.media.toAdmin(m)), total);
  }

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        alt_de: { type: 'string' },
        alt_en: { type: 'string' },
        alt_ar: { type: 'string' },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 100 * 1024 * 1024 } }))
  upload(@UploadedFile() file: Express.Multer.File, @Body() body: Record<string, string>) {
    return this.media.upload(file, { de: body.alt_de, en: body.alt_en, ar: body.alt_ar });
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: { alt?: Record<string, string>; focalX?: number; focalY?: number },
  ) {
    return this.media.updateMeta(id, body);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.media.remove(id);
    return { id };
  }
}
