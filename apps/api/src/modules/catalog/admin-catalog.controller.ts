import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { Staff } from '../../common/decorators/auth.decorators';
import { parseListQuery, sendList } from '../../common/list-query';
import { PrismaService } from '../../prisma/prisma.service';
import { CategoryInputDto, ProductInputDto } from './admin-catalog.dto';
import { AdminCatalogService } from './admin-catalog.service';

@ApiTags('admin/catalog')
@Controller('admin')
@Staff('EDITOR')
export class AdminCatalogController {
  constructor(
    private readonly svc: AdminCatalogService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('products')
  async list(@Query() query: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const q = parseListQuery(query, ['createdAt', 'updatedAt', 'priceCents', 'stock', 'sku', 'sort'], { sort: 'asc' });
    const where: Prisma.ProductWhereInput = {};
    if (q.raw.status) where.status = q.raw.status as Prisma.EnumProductStatusFilter['equals'];
    if (q.raw.categoryId) where.categoryId = q.raw.categoryId;
    if (q.raw.lowStock === 'true') where.stock = { lte: 3 };
    if (q.q) {
      where.OR = [
        { sku: { contains: q.q, mode: 'insensitive' } },
        { translations: { some: { name: { contains: q.q, mode: 'insensitive' } } } },
      ];
    }
    const { items, total } = await this.svc.list(where, q.skip, q.take, q.orderBy ?? { sort: 'asc' });
    return sendList(res, items, total);
  }

  @Get('products/:id')
  get(@Param('id') id: string) {
    return this.svc.get(id);
  }

  @Post('products')
  create(@Body() dto: ProductInputDto) {
    return this.svc.save(null, dto);
  }

  @Patch('products/:id')
  update(@Param('id') id: string, @Body() dto: ProductInputDto) {
    return this.svc.save(id, dto);
  }

  @Patch('products/:id/stock')
  async stock(@Param('id') id: string, @Body() body: { stock: number }) {
    await this.prisma.product.update({ where: { id }, data: { stock: Math.max(0, Math.floor(body.stock)) } });
    return this.svc.get(id);
  }

  @Get('products-translation-status')
  translationStatus() {
    return this.svc.translationStatus();
  }

  @Post('products/:id/translate-draft')
  translate(@Param('id') id: string) {
    return this.svc.translateDraft(id);
  }

  @Delete('products/:id')
  remove(@Param('id') id: string) {
    return this.svc.remove(id);
  }

  /** Permanent delete – only for products that are already archived. */
  @Delete('products/:id/permanent')
  purge(@Param('id') id: string) {
    return this.svc.purge(id);
  }

  // ───────── categories ─────────

  @Get('categories')
  async categories(@Res({ passthrough: true }) res: Response) {
    const items = await this.svc.listCategories();
    return sendList(res, items, items.length);
  }

  @Get('categories/:id')
  async category(@Param('id') id: string) {
    return (await this.svc.listCategories()).find((c) => c.id === id);
  }

  @Post('categories')
  createCategory(@Body() dto: CategoryInputDto) {
    return this.svc.saveCategory(null, dto);
  }

  @Patch('categories/:id')
  updateCategory(@Param('id') id: string, @Body() dto: CategoryInputDto) {
    return this.svc.saveCategory(id, dto);
  }

  @Delete('categories/:id')
  async removeCategory(@Param('id') id: string) {
    await this.prisma.category.delete({ where: { id } });
    return { id };
  }
}
