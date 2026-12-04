import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { INQUIRY_TOPICS, LOCALES } from '@mermok/shared';

export class InquiryDto {
  @ApiPropertyOptional({ enum: INQUIRY_TOPICS }) @IsOptional() @IsIn(INQUIRY_TOPICS) topic?: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(120) name: string;
  @ApiProperty() @IsEmail() email: string;
  @ApiPropertyOptional() @IsOptional() @IsString() productId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) orderNumber?: string;
  @ApiProperty() @IsString() @MinLength(5) @MaxLength(5000) message: string;
  @ApiPropertyOptional({ enum: LOCALES }) @IsOptional() @IsIn(LOCALES) locale?: string;
  @ApiPropertyOptional({ description: 'Honeypot – must stay empty' }) @IsOptional() @IsString() website?: string;
}

export class WithdrawalDto {
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(40) orderNumber: string;
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) items?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) reason?: string;
  @ApiPropertyOptional({ enum: LOCALES }) @IsOptional() @IsIn(LOCALES) locale?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() website?: string;
}

export class NewsletterDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiPropertyOptional({ enum: LOCALES }) @IsOptional() @IsIn(LOCALES) locale?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() website?: string;
}
