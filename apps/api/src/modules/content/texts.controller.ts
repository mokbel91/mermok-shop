import { Body, Controller, Delete, Get, Put, Query } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { LOCALES, type Locale } from '@mermok/shared';
import { Staff } from '../../common/decorators/auth.decorators';
import { TextsService } from './texts.service';

class TextItemDto {
  @IsIn(LOCALES) locale: Locale;
  @IsString() @MinLength(3) @MaxLength(200) key: string;
  @IsString() @MaxLength(5000) value: string;
}

class SaveTextsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => TextItemDto)
  items: TextItemDto[];
}

class VisibilityDto {
  @IsString() @MinLength(3) @MaxLength(200) key: string;
  @IsBoolean() hidden: boolean;
}

/** Public: the storefront merges these over its built-in texts. */
@ApiExcludeController()
@Controller()
export class TextsController {
  constructor(private readonly texts: TextsService) {}

  @Get('texts')
  overrides(@Query('locale') locale?: string) {
    const l = (LOCALES as readonly string[]).includes(locale ?? '') ? (locale as Locale) : 'de';
    return this.texts.publicOverrides(l);
  }
}

/** Editors change texts and images of the storefront without touching code. */
@ApiExcludeController()
@Controller('admin/texts')
export class AdminTextsController {
  constructor(private readonly texts: TextsService) {}

  @Get()
  @Staff('EDITOR')
  all() {
    return this.texts.adminAll();
  }

  @Put()
  @Staff('EDITOR')
  save(@Body() dto: SaveTextsDto) {
    return this.texts.save(dto.items);
  }

  @Put('visibility')
  @Staff('EDITOR')
  visibility(@Body() dto: VisibilityDto) {
    return this.texts.setHidden(dto.key, dto.hidden);
  }

  @Delete()
  @Staff('EDITOR')
  reset(@Query('key') key: string, @Query('locale') locale?: string) {
    const l = (LOCALES as readonly string[]).includes(locale ?? '') ? (locale as Locale) : undefined;
    return this.texts.reset(key, l);
  }
}
