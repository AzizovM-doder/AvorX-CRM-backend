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

/**
 * Progressive subscription limits.
 * FREE → very limited. Each tier unlocks more capacity.
 * MAX → effectively unlimited (999999 sentinel = no real ceiling).
 */
export const TIER_LIMITS: Record<SubscriptionTier, TierLimits> = {
  [SubscriptionTier.FREE]: {
    maxProducts: 30,
    maxUsers: 1,    // Only the manager themselves, no sellers
    maxStores: 1,
  },
  [SubscriptionTier.LITE]: {
    maxProducts: 150,
    maxUsers: 3,
    maxStores: 2,
  },
  [SubscriptionTier.LITE_PLUS]: {
    maxProducts: 500,
    maxUsers: 8,
    maxStores: 3,
  },
  [SubscriptionTier.PRO]: {
    maxProducts: 2000,
    maxUsers: 25,
    maxStores: 10,
  },
  [SubscriptionTier.MAX]: {
    maxProducts: 999999, // No limit
    maxUsers: 999999,    // No limit
    maxStores: 999999,   // No limit
  },
};
