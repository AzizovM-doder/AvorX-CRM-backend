import { IsEnum, IsDateString, IsOptional, IsBoolean } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SubscriptionTier } from '@prisma/client';

export class UpdateSubscriptionDto {
  @ApiPropertyOptional({
    description: 'The subscription tier level',
    enum: SubscriptionTier,
    example: SubscriptionTier.MAX,
  })
  @IsEnum(SubscriptionTier)
  @IsOptional()
  tier?: SubscriptionTier;

  @ApiPropertyOptional({
    description: 'The end date of the subscription',
    example: '2027-12-31T23:59:59.999Z',
    type: String,
    format: 'date-time',
  })
  @IsDateString()
  @IsOptional()
  endsAt?: string;

  @ApiPropertyOptional({
    description: 'Whether the subscription is currently active',
    example: true,
    type: Boolean,
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
