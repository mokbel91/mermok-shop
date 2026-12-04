import { Global, Module } from '@nestjs/common';
import { AdminContentController, ContentController } from './content.controller';
import { SettingsService } from './settings.service';

@Global()
@Module({
  controllers: [ContentController, AdminContentController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class ContentModule {}
