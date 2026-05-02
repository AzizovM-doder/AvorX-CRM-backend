import { IsEnum, IsNumber, IsOptional, IsString, IsBoolean, IsArray, Min } from 'class-validator';
import { SubscriptionTier } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSubscriptionPlanDto {
  @ApiProperty({ description: 'Номи нақша (масалан: Pro, Lite)', example: 'Pro' })
  @IsString()
  name: string;

  @ApiProperty({ enum: SubscriptionTier, description: 'Сатҳи нақша' })
  @IsEnum(SubscriptionTier)
  tier: SubscriptionTier;

  @ApiProperty({ description: 'Нархи нақша бо Сомонӣ (TJS)', example: 150 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional({ description: 'Тавсифи нақша' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Рӯйхати имкониятҳо', example: ['POS', 'AI Analytics'] })
  @IsArray()
  @IsString({ each: true })
  features: string[];

  @ApiPropertyOptional({ description: 'Ранги нақша барои UI', example: 'amber' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({ description: 'Оё ин нақша машҳур аст?', example: true })
  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;
}

export class UpdateSubscriptionPlanDto {
  @ApiPropertyOptional({ description: 'Номи нақша' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Нархи нақша бо Сомонӣ (TJS)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ description: 'Тавсифи нақша' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Рӯйхати имкониятҳо' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @ApiPropertyOptional({ description: 'Ранги нақша барои UI' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({ description: 'Оё ин нақша машҳур аст?' })
  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;
}
