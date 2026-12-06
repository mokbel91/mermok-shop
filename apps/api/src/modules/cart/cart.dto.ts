import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { DELIVERY_METHODS, LOCALES, type DeliveryMethod } from '@mermok/shared';

export class AddItemDto {
  @ApiProperty() @IsString() productId: string;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @IsString({ each: true })
  variantIds?: string[];
  @ApiProperty({ minimum: 1, maximum: 99 }) @IsInt() @Min(1) @Max(99) quantity: number;
}

export class UpdateItemDto {
  @ApiProperty({ minimum: 0, maximum: 99 }) @IsInt() @Min(0) @Max(99) quantity: number;
}

export class UpdateCartDto {
  @ApiPropertyOptional({ enum: DELIVERY_METHODS })
  @IsOptional()
  @IsIn(DELIVERY_METHODS)
  deliveryMethod?: DeliveryMethod;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() giftWrap?: boolean;
}

/** German address, PLZ = 5 digits (FR-28). Mirrors addressSchema in @mermok/shared. */
export class AddressDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(80) firstName: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(80) lastName: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) company?: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(120) street: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(12) houseNumber: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) addressLine2?: string;
  @ApiProperty({ example: '10115' }) @Matches(/^\d{5}$/) postalCode: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(80) city: string;
  @ApiProperty({ enum: ['DE'] }) @IsIn(['DE']) country: 'DE';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) phone?: string;
}

export class CheckoutRequestDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty({ enum: LOCALES }) @IsIn(LOCALES) locale: string;
  @ApiProperty({ type: AddressDto }) @ValidateNested() @Type(() => AddressDto) shippingAddress: AddressDto;
  @ApiProperty() @IsBoolean() billingSameAsShipping: boolean;
  @ApiPropertyOptional({ type: AddressDto })
  @ValidateIf((o: CheckoutRequestDto) => !o.billingSameAsShipping)
  @ValidateNested()
  @Type(() => AddressDto)
  billingAddress?: AddressDto;
  @ApiProperty({ enum: DELIVERY_METHODS }) @IsIn(DELIVERY_METHODS) deliveryMethod: DeliveryMethod;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() giftWrap?: boolean;
  @ApiPropertyOptional({ enum: ['PRIVATE', 'BUSINESS'] }) @IsOptional() @IsIn(['PRIVATE', 'BUSINESS']) customerType?: 'PRIVATE' | 'BUSINESS';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) vatId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) note?: string;
  @ApiProperty({ description: 'AGB + Widerrufsbelehrung accepted' }) @Equals(true) acceptTerms: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() newsletter?: boolean;
}
