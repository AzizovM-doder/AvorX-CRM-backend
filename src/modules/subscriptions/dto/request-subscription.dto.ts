import { IsEnum } from 'class-validator';
import { SubscriptionTier } from '@prisma/client';

export class RequestSubscriptionDto {
  @IsEnum(SubscriptionTier)
  requestedTier!: SubscriptionTier;
}
