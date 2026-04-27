import { ApiProperty } from '@nestjs/swagger';
import { SubscriptionTier } from '@prisma/client';
import { IsEnum, IsNumber, Min } from 'class-validator';

export class ActivateSubscriptionDto {
  @ApiProperty({
    enum: SubscriptionTier,
    example: SubscriptionTier.PRO,
    description: 'Навъи обуна',
  })
  @IsEnum(SubscriptionTier)
  tier: SubscriptionTier;

  @ApiProperty({ example: 30, description: 'Миқдори рӯзҳо' })
  @IsNumber()
  @Min(1)
  days: number;
}
