import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { LOCALES } from '@mermok/shared';

export class ProductTranslationDto {
  @ApiProperty({ enum: LOCALES }) @IsIn(LOCALES) locale: string;
  @ApiProperty() @IsString() @MaxLength(160) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) slug?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) subtitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) material?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) manufacturing?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) finishLabel?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() care?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() safetyInfo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) seoTitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(320) seoDescription?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDraft?: boolean;
}

export class VariantInputDto {
  @ApiPropertyOptional() @IsOptional() @IsString() id?: string;
  @ApiProperty() @IsString() @MinLength(1) sku: string;
  @ApiProperty({ enum: ['finish', 'size'] }) @IsIn(['finish', 'size']) option: string;
  @ApiProperty() @IsInt() priceDeltaCents: number;
  @ApiProperty() @IsInt() @Min(0) stock: number;
  @ApiProperty({ example: { de: 'Natur', en: 'Natural', ar: 'طبيعي' } }) @IsObject() labels: Record<string, string>;
}

export class ProcessStepInputDto {
  @ApiPropertyOptional() @IsOptional() @IsString() id?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() visible?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) imageUrl?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) videoUrl?: string | null;
  @ApiProperty({ example: { de: 'Hämmern', en: 'Hammering', ar: 'الطرق' } }) @IsObject() titles: Record<string, string>;
  @ApiProperty({ example: { de: '…', en: '…', ar: '…' } }) @IsObject() texts: Record<string, string>;
}

export class ProductInputDto {
  @ApiProperty() @IsString() @MinLength(2) sku: string;
  @ApiProperty() @IsInt() @Min(0) priceCents: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) compareAtCents?: number | null;
  @ApiProperty() @IsInt() @Min(0) stock: number;
  @ApiPropertyOptional({ enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
  status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  @ApiPropertyOptional({ enum: ['NEW', 'BESTSELLER', 'HANDMADE'] })
  @IsOptional()
  @IsIn(['NEW', 'BESTSELLER', 'HANDMADE', null])
  badge?: 'NEW' | 'BESTSELLER' | 'HANDMADE' | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() featured?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isUnique?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() sort?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() foodSafe?: boolean;
  @ApiPropertyOptional({ enum: ['natural', 'lacquered', 'antique'] })
  @IsOptional()
  @IsIn(['natural', 'lacquered', 'antique', null])
  finish?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() weightG?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsNumber() heightCm?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsNumber() widthCm?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsNumber() depthCm?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsString() videoUrl?: string | null;
  @ApiPropertyOptional({ description: 'Show the manufacturing process on the product page' }) @IsOptional() @IsBoolean() showProcess?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() categoryId?: string | null;

  @ApiProperty({ type: [ProductTranslationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductTranslationDto)
  translations: ProductTranslationDto[];

  @ApiPropertyOptional({ type: [VariantInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => VariantInputDto)
  variants?: VariantInputDto[];

  @ApiPropertyOptional({ type: [ProcessStepInputDto], description: 'Manufacturing process sections in display order' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessStepInputDto)
  processSteps?: ProcessStepInputDto[];

  @ApiPropertyOptional({ type: [String], description: 'Media ids in display order' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imageIds?: string[];
}

export class CategoryTranslationDto {
  @ApiProperty({ enum: LOCALES }) @IsIn(LOCALES) locale: string;
  @ApiProperty() @IsString() @MaxLength(120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) slug?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() seoTitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() seoDescription?: string;
}

export class CategoryInputDto {
  @ApiProperty() @IsString() @MinLength(2) key: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sort?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() imageId?: string | null;
  @ApiProperty({ type: [CategoryTranslationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CategoryTranslationDto)
  translations: CategoryTranslationDto[];
}
