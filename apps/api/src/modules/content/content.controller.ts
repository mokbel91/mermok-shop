import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Put, Query, Res } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsObject, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import type { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { LOCALES, type FaqItemDto, type Locale, type PageDto } from '@mermok/shared';
import { Staff } from '../../common/decorators/auth.decorators';
import { ReqLocale } from '../../common/decorators/locale.decorator';
import { pickTranslation, slugify, slugsOf } from '../../common/i18n/translate';
import { parseListQuery, sendList } from '../../common/list-query';
import { PrismaService } from '../../prisma/prisma.service';
import { RevalidateService } from '../seo/revalidate.service';
import { SettingsService, type AllSettings } from './settings.service';

class PageTranslationDto {
  @ApiProperty({ enum: LOCALES }) @IsIn(LOCALES) locale: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(200) title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() slug?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() body?: string;
  @ApiPropertyOptional() @IsOptional() @IsObject() blocks?: Record<string, unknown>;
  @ApiPropertyOptional() @IsOptional() @IsString() seoTitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() seoDescription?: string;
}

class PageInputDto {
  @ApiProperty() @IsString() @MinLength(2) key: string;
  @ApiProperty({ type: [PageTranslationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PageTranslationDto)
  translations: PageTranslationDto[];
}

class FaqInputDto {
  @ApiProperty({ enum: ['shipping', 'returns', 'care', 'custom'] }) @IsIn(['shipping', 'returns', 'care', 'custom']) category: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sort?: number;
  @ApiProperty({ example: { de: { question: '', answer: '' } } }) @IsObject() translations: Record<string, { question: string; answer: string }>;
}

class RedirectInputDto {
  @ApiProperty() @IsString() fromPath: string;
  @ApiProperty() @IsString() toPath: string;
  @ApiPropertyOptional() @IsOptional() @IsIn([301, 302, 308]) statusCode?: number;
}

const pageInclude = { translations: true } as const;
type PageWithTr = Prisma.PageGetPayload<{ include: typeof pageInclude }>;

function pageDto(p: PageWithTr, locale: Locale): PageDto {
  const tr = pickTranslation(p.translations, locale);
  return {
    key: p.key,
    title: tr?.title ?? p.key,
    slug: tr?.slug ?? p.key,
    slugs: slugsOf(p.translations),
    body: tr?.body ?? '',
    blocks: tr?.blocks ?? null,
    seoTitle: tr?.seoTitle ?? null,
    seoDescription: tr?.seoDescription ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

const LEGAL_PAGE_KEYS = ['impressum', 'datenschutz', 'agb', 'widerrufsbelehrung', 'versand', 'barrierefreiheit'];

@ApiTags('content')
@Controller()
export class ContentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  @Get('pages/key/:key')
  async byKey(@Param('key') key: string, @ReqLocale() locale: Locale) {
    const p = await this.prisma.page.findUnique({ where: { key }, include: pageInclude });
    if (!p) throw new NotFoundException('errors.notFound');
    return pageDto(p, locale);
  }

  @Get('pages/:slug')
  async bySlug(@Param('slug') slug: string, @ReqLocale() locale: Locale) {
    const p = await this.prisma.page.findFirst({
      where: { translations: { some: { slug, locale } } },
      include: pageInclude,
    });
    if (!p) throw new NotFoundException('errors.notFound');
    return pageDto(p, locale);
  }

  @Get('faq')
  async faq(@ReqLocale() locale: Locale): Promise<FaqItemDto[]> {
    const items = await this.prisma.faqItem.findMany({ orderBy: { sort: 'asc' }, include: { translations: true } });
    return items.map((f) => {
      const tr = pickTranslation(f.translations, locale);
      return { id: f.id, category: f.category, question: tr?.question ?? '', answer: tr?.answer ?? '' };
    });
  }

  @Get('settings')
  publicSettings() {
    return this.settings.public();
  }

  @Get('redirects')
  redirects() {
    return this.prisma.redirect.findMany({ select: { fromPath: true, toPath: true, statusCode: true } });
  }
}

@ApiTags('admin/content')
@Controller('admin')
export class AdminContentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly revalidate: RevalidateService,
  ) {}

  // ───────── pages ─────────

  @Get('pages')
  @Staff('EDITOR')
  async pages(@Res({ passthrough: true }) res: Response) {
    const rows = await this.prisma.page.findMany({ orderBy: { key: 'asc' }, include: pageInclude });
    return sendList(res, rows.map((p) => ({ ...p, title: pickTranslation(p.translations, 'de')?.title ?? p.key })), rows.length);
  }

  @Get('pages/:id')
  @Staff('EDITOR')
  page(@Param('id') id: string) {
    return this.prisma.page.findUniqueOrThrow({ where: { id }, include: pageInclude });
  }

  private async savePage(id: string | null, dto: PageInputDto) {
    const page = id
      ? await this.prisma.page.update({ where: { id }, data: { key: dto.key } })
      : await this.prisma.page.create({ data: { key: dto.key } });
    for (const t of dto.translations) {
      const { locale, ...rest } = t;
      const row = { ...rest, slug: slugify(t.slug || t.title), body: t.body ?? '', blocks: (t.blocks ?? undefined) as Prisma.InputJsonValue | undefined };
      await this.prisma.pageTranslation.upsert({
        where: { pageId_locale: { pageId: page.id, locale } },
        update: row,
        create: { pageId: page.id, locale, ...row },
      });
    }
    await this.prisma.page.update({ where: { id: page.id }, data: { updatedAt: new Date() } });
    this.revalidate.trigger(['pages', `page:${page.key}`]);
    return this.prisma.page.findUniqueOrThrow({ where: { id: page.id }, include: pageInclude });
  }

  @Post('pages')
  @Staff('EDITOR')
  createPage(@Body() dto: PageInputDto) {
    return this.savePage(null, dto);
  }

  @Patch('pages/:id')
  @Staff('EDITOR')
  updatePage(@Param('id') id: string, @Body() dto: PageInputDto) {
    return this.savePage(id, dto);
  }

  @Delete('pages/:id')
  @Staff('ADMIN')
  async deletePage(@Param('id') id: string) {
    // legally required pages can be edited, never deleted (a missing Impressum or Widerrufsbelehrung is a legal risk)
    const page = await this.prisma.page.findUniqueOrThrow({ where: { id }, select: { key: true } });
    if (LEGAL_PAGE_KEYS.includes(page.key)) throw new BadRequestException('errors.legalPageLocked');
    await this.prisma.page.delete({ where: { id } });
    return { id };
  }

  // ───────── FAQ ─────────

  @Get('faq')
  @Staff('EDITOR')
  async faqList(@Res({ passthrough: true }) res: Response) {
    const rows = await this.prisma.faqItem.findMany({ orderBy: { sort: 'asc' }, include: { translations: true } });
    const items = rows.map((f) => ({
      id: f.id,
      category: f.category,
      sort: f.sort,
      question: pickTranslation(f.translations, 'de')?.question ?? '',
      translations: Object.fromEntries(f.translations.map((t) => [t.locale, { question: t.question, answer: t.answer }])),
    }));
    return sendList(res, items, items.length);
  }

  @Get('faq/:id')
  @Staff('EDITOR')
  async faqItem(@Param('id') id: string) {
    const f = await this.prisma.faqItem.findUniqueOrThrow({ where: { id }, include: { translations: true } });
    return { id: f.id, category: f.category, sort: f.sort, translations: Object.fromEntries(f.translations.map((t) => [t.locale, { question: t.question, answer: t.answer }])) };
  }

  private async saveFaq(id: string | null, dto: FaqInputDto) {
    const item = id
      ? await this.prisma.faqItem.update({ where: { id }, data: { category: dto.category, sort: dto.sort ?? 0 } })
      : await this.prisma.faqItem.create({ data: { category: dto.category, sort: dto.sort ?? 0 } });
    for (const [locale, t] of Object.entries(dto.translations)) {
      if (!t?.question) continue;
      await this.prisma.faqTranslation.upsert({
        where: { faqId_locale: { faqId: item.id, locale } },
        update: { question: t.question, answer: t.answer ?? '' },
        create: { faqId: item.id, locale, question: t.question, answer: t.answer ?? '' },
      });
    }
    this.revalidate.trigger(['faq']);
    return this.faqItem(item.id);
  }

  @Post('faq')
  @Staff('EDITOR')
  createFaq(@Body() dto: FaqInputDto) {
    return this.saveFaq(null, dto);
  }

  @Patch('faq/:id')
  @Staff('EDITOR')
  updateFaq(@Param('id') id: string, @Body() dto: FaqInputDto) {
    return this.saveFaq(id, dto);
  }

  @Delete('faq/:id')
  @Staff('EDITOR')
  async deleteFaq(@Param('id') id: string) {
    await this.prisma.faqItem.delete({ where: { id } });
    this.revalidate.trigger(['faq']);
    return { id };
  }

  // ───────── settings (admin only) ─────────

  @Get('settings')
  @Staff('ADMIN')
  allSettings() {
    return this.settings.all();
  }

  @Put('settings')
  @Staff('ADMIN')
  async updateSettings(@Body() body: Partial<AllSettings>) {
    const res = await this.settings.update(body);
    this.revalidate.trigger(['settings']);
    return res;
  }

  // ───────── redirects ─────────

  @Get('redirects')
  @Staff('EDITOR')
  async redirectList(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['createdAt', 'fromPath']);
    const [items, total] = await Promise.all([
      this.prisma.redirect.findMany({ skip: q.skip, take: q.take, orderBy: q.orderBy }),
      this.prisma.redirect.count(),
    ]);
    return sendList(res, items, total);
  }

  @Get('redirects/:id')
  @Staff('EDITOR')
  redirect(@Param('id') id: string) {
    return this.prisma.redirect.findUniqueOrThrow({ where: { id } });
  }

  @Post('redirects')
  @Staff('EDITOR')
  createRedirect(@Body() dto: RedirectInputDto) {
    this.revalidate.trigger(['redirects']);
    return this.prisma.redirect.create({ data: dto });
  }

  @Patch('redirects/:id')
  @Staff('EDITOR')
  updateRedirect(@Param('id') id: string, @Body() dto: RedirectInputDto) {
    this.revalidate.trigger(['redirects']);
    return this.prisma.redirect.update({ where: { id }, data: dto });
  }

  @Delete('redirects/:id')
  @Staff('EDITOR')
  async deleteRedirect(@Param('id') id: string) {
    await this.prisma.redirect.delete({ where: { id } });
    this.revalidate.trigger(['redirects']);
    return { id };
  }
}
