import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Locale } from '@mermok/shared';
import { ReqLocale } from '../../common/decorators/locale.decorator';
import { CatalogService, type ProductQuery } from './catalog.service';

const num = (v: unknown) => (v === undefined || v === '' ? undefined : Number(v));

function toQuery(raw: Record<string, string | undefined>): ProductQuery {
  return {
    category: raw.category,
    minPrice: num(raw.minPrice),
    maxPrice: num(raw.maxPrice),
    finish: raw.finish,
    height: raw.height,
    featured: raw.featured === 'true',
    unique: raw.unique === 'true',
    q: raw.q?.trim() || undefined,
    ids: raw.ids,
    sort: (raw.sort as ProductQuery['sort']) ?? 'featured',
    page: num(raw.page),
    pageSize: num(raw.pageSize),
  };
}

@ApiTags('catalog')
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('products')
  @ApiQuery({ name: 'locale', required: false, enum: ['de', 'en', 'ar'] })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'minPrice', required: false, description: 'cents' })
  @ApiQuery({ name: 'maxPrice', required: false, description: 'cents' })
  @ApiQuery({ name: 'finish', required: false, description: 'natural,lacquered,antique' })
  @ApiQuery({ name: 'height', required: false, description: 'lt20,20to35,gt35' })
  @ApiQuery({ name: 'sort', required: false, enum: ['featured', 'newest', 'price_asc', 'price_desc'] })
  @ApiQuery({ name: 'unique', required: false, description: 'true = one-of-a-kind pieces only' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  list(@ReqLocale() locale: Locale, @Query() raw: Record<string, string>) {
    return this.catalog.list(locale, toQuery(raw));
  }

  @Get('products/facets')
  async facets(@ReqLocale() locale: Locale, @Query() raw: Record<string, string>) {
    const [range, counts] = await Promise.all([
      this.catalog.facets(),
      this.catalog.facetCounts(locale, toQuery(raw)),
    ]);
    return { ...range, counts };
  }

  @Get('products/:slug')
  bySlug(@ReqLocale() locale: Locale, @Param('slug') slug: string) {
    return this.catalog.bySlug(locale, decodeURIComponent(slug));
  }

  @Get('categories')
  categories(@ReqLocale() locale: Locale) {
    return this.catalog.categories(locale);
  }

  @Get('search/suggest')
  suggest(@ReqLocale() locale: Locale, @Query('q') q: string) {
    return this.catalog.suggest(locale, q ?? '');
  }
}
