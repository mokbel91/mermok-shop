import { Global, Module } from '@nestjs/common';
import { AdminContentController, ContentController } from './content.controller';
import { SettingsService } from './settings.service';
import { AdminTextsController, TextsController } from './texts.controller';
import { TextsService } from './texts.service';

@Global()
@Module({
  controllers: [ContentController, AdminContentController, TextsController, AdminTextsController],
  providers: [SettingsService, TextsService],
  exports: [SettingsService],
})
export class ContentModule {}
