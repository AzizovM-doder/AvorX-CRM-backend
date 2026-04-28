import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_SUBSCRIPTION_KEY = 'isPublicSubscription';
export const SkipSubscriptionCheck = () =>
  SetMetadata(IS_PUBLIC_SUBSCRIPTION_KEY, true);
