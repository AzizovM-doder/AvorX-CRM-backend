import { SetMetadata } from '@nestjs/common';
import { SubscriptionTier } from '@prisma/client';

export const SUBSCRIPTION_TIER_KEY = 'subscription_tier';
export const RequireSubscription = (tier: SubscriptionTier) =>
  SetMetadata(SUBSCRIPTION_TIER_KEY, tier);
