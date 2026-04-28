import { SubscriptionTier } from '@prisma/client';

export enum LimitType {
  PRODUCTS = 'PRODUCTS',
  USERS = 'USERS',
  STORES = 'STORES',
}

export interface TierLimits {
  maxProducts: number;
  maxUsers: number;
  maxStores: number;
}

export const TIER_LIMITS: Record<SubscriptionTier, TierLimits> = {
  [SubscriptionTier.FREE]: {
    maxProducts: 50,
    maxUsers: 2,
    maxStores: 1,
  },
  [SubscriptionTier.LITE]: {
    maxProducts: 200,
    maxUsers: 5,
    maxStores: 1,
  },
  [SubscriptionTier.LITE_PLUS]: {
    maxProducts: 500,
    maxUsers: 10,
    maxStores: 2,
  },
  [SubscriptionTier.PRO]: {
    maxProducts: 2000,
    maxUsers: 25,
    maxStores: 5,
  },
  [SubscriptionTier.MAX]: {
    maxProducts: 1000000, // Unlimited
    maxUsers: 1000,
    maxStores: 100,
  },
};
