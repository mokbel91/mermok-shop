import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { LOCALES } from '@mermok/shared';
import { IsAcceptablePassword, PASSWORD_MIN_LENGTH } from '../../common/security/password-policy';

export class LoginDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() @MinLength(1) password: string;
  /** 6-digit authenticator code (staff with 2FA) */
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(10) code?: string;
}

export class TotpCodeDto {
  @ApiProperty() @IsString() @MinLength(6) @MaxLength(10) code: string;
}

export class RegisterDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH }) @IsString() @MaxLength(200) @IsAcceptablePassword() password: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) firstName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) lastName?: string;
  @ApiPropertyOptional({ enum: LOCALES }) @IsOptional() @IsIn(LOCALES) locale?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() marketingConsent?: boolean;
  /** honeypot – a hidden field that people never fill in */
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) website?: string;
}

export class VerifyEmailDto {
  @ApiProperty() @IsString() @MinLength(20) @MaxLength(200) token: string;
}

export class ResetRequestDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiPropertyOptional({ enum: ['customer', 'staff'] })
  @IsOptional()
  @IsIn(['customer', 'staff'])
  kind?: 'customer' | 'staff';
}

export class ResetConfirmDto {
  @ApiProperty() @IsString() token: string;
  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH }) @IsString() @MaxLength(200) @IsAcceptablePassword() password: string;
}
