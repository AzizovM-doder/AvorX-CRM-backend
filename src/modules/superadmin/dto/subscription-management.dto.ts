import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { SubscriptionTier } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChangeSubscriptionTierDto {
  @ApiProperty({ enum: SubscriptionTier, description: 'Тариқи обунаи нав' })
  @IsEnum(SubscriptionTier)
  tier!: SubscriptionTier;

  @ApiPropertyOptional({ description: 'Муддат дар рӯз (пешфарз: 30)', example: 30 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  durationDays?: number;
}
