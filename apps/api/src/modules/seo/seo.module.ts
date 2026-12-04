import { Global, Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { RevalidateService } from './revalidate.service';
import { SeoController } from './seo.controller';

@Global()
@Module({
  imports: [CatalogModule],
  controllers: [SeoController],
  providers: [RevalidateService],
  exports: [RevalidateService],
})
export class SeoModule {}
