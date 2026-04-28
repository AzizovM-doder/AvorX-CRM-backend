import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsInt,
  IsOptional,
  IsDateString,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PromoType } from '@prisma/client';

export class CreatePromoDto {
  @ApiProperty({ example: 'SUMMER2026', description: 'The promo code string' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({
    enum: PromoType,
    example: PromoType.PERCENT,
    description: 'Type of the promo',
  })
  @IsEnum(PromoType)
  @IsNotEmpty()
  type: PromoType;

  @ApiProperty({
    example: 10,
    description: 'The value (e.g., 10 for 10% or 10 days)',
  })
  @IsInt()
  @IsNotEmpty()
  value: number;

  @ApiPropertyOptional({
    example: 100,
    description: 'Maximum times this code can be used',
  })
  @IsInt()
  @IsOptional()
  maxUses?: number;

  @ApiProperty({
    example: '2026-12-31T23:59:59.999Z',
    description: 'Expiration date',
  })
  @IsDateString()
  @IsNotEmpty()
  expiresAt: string;

  @ApiPropertyOptional({ example: true, description: 'Is the promo active?' })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdatePromoDto {
  @ApiPropertyOptional({ example: 'SUMMER2026' })
  @IsString()
  @IsOptional()
  code?: string;

  @ApiPropertyOptional({ enum: PromoType })
  @IsEnum(PromoType)
  @IsOptional()
  type?: PromoType;

  @ApiPropertyOptional({ example: 10 })
  @IsInt()
  @IsOptional()
  value?: number;

  @ApiPropertyOptional({ example: 100 })
  @IsInt()
  @IsOptional()
  maxUses?: number;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.999Z' })
  @IsDateString()
  @IsOptional()
  expiresAt?: string;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
