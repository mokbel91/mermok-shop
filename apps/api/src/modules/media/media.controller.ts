import {
  BadRequestException,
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
import { ApiBody, ApiConsumes, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { closeSync, mkdirSync, openSync, readSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { diskStorage } from 'multer';
import { StorageService } from './storage.service';
import type { Response } from 'express';
import { Staff } from '../../common/decorators/auth.decorators';
import { parseListQuery, sendList } from '../../common/list-query';
import { PrismaService } from '../../prisma/prisma.service';
import { MediaService } from './media.service';

const SITE_FILE_TYPES: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'image/gif': '.gif',
};

/** Magic-number check for uploaded site files (video/GIF). */
function looksLike(path: string, mime: string): boolean {
  const head = Buffer.alloc(16);
  let fd: number | undefined;
  try {
    fd = openSync(path, 'r');
    readSync(fd, head, 0, 16, 0);
  } catch {
    return false;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
  if (mime === 'image/gif') return head.subarray(0, 4).toString('latin1') === 'GIF8';
  if (mime === 'video/webm') return head.readUInt32BE(0) === 0x1a45dfa3;
  // MP4 / MOV (ISO base media): "ftyp" box at byte 4 (some QuickTime files start with "moov"/"wide"/"mdat")
  const box = head.subarray(4, 8).toString('latin1');
  return ['ftyp', 'moov', 'wide', 'mdat', 'free', 'skip'].includes(box);
}

@ApiTags('admin/media')
@Controller('admin/media')
@Staff('EDITOR')
export class MediaController {
  constructor(
    private readonly media: MediaService,
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /**
   * Videos and animated GIFs for the site (workshop film, product films): written straight to disk,
   * not through the image pipeline. Only with local storage; max 300 MB.
   */
  @ApiExcludeEndpoint()
  @Post('file')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          const dir = join(process.cwd(), 'uploads', 'site');
          mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (_req, file, cb) => cb(null, `${randomUUID()}${SITE_FILE_TYPES[file.mimetype] ?? ''}`),
      }),
      limits: { fileSize: 300 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => cb(null, file.mimetype in SITE_FILE_TYPES),
    }),
  )
  siteFile(@UploadedFile() file?: Express.Multer.File) {
    if (!this.storage.isLocal) throw new BadRequestException('Direct video upload needs local storage');
    if (!file) throw new BadRequestException('Unsupported file. Use MP4, WebM, MOV or GIF (max 300 MB).');
    // the browser-supplied MIME type is not trusted: check the real file signature, delete anything else
    if (!looksLike(file.path, file.mimetype)) {
      try {
        unlinkSync(file.path);
      } catch {
        /* already gone */
      }
      throw new BadRequestException('The file content does not match its type. Use MP4, WebM, MOV or GIF.');
    }
    return { url: this.storage.publicUrl(`site/${file.filename}`), mime: file.mimetype, size: file.size };
  }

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
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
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
