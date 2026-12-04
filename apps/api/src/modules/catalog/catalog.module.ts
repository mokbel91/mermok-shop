import { Module } from '@nestjs/common';
import { AdminCatalogController } from './admin-catalog.controller';
import { AdminCatalogService } from './admin-catalog.service';
import { CatalogController } from './catalog.controller';
import { CatalogMapper } from './catalog.mapper';
import { CatalogService } from './catalog.service';

@Module({
  controllers: [CatalogController, AdminCatalogController],
  providers: [CatalogService, CatalogMapper, AdminCatalogService],
  exports: [CatalogService, CatalogMapper],
})
export class CatalogModule {}
