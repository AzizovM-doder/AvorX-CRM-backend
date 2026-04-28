import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { SubscriptionTier } from '@prisma/client';
import { TIER_LIMITS, LimitType } from './constants/limits.constant';

@Injectable()
export class LimitsService {
  constructor(private prisma: PrismaService) {}

  getLimits(tier: SubscriptionTier) {
    return TIER_LIMITS[tier] || TIER_LIMITS[SubscriptionTier.FREE];
  }

  async getStoreUsage(storeId: string, type: LimitType): Promise<number> {
    switch (type) {
      case LimitType.PRODUCTS:
        return this.prisma.product.count({
          where: { storeId, deletedAt: null },
        });
      case LimitType.USERS:
        return this.prisma.user.count({
          where: { storeId, deletedAt: null },
        });
      default:
        return 0;
    }
  }

  async getManagerStoreCount(managerId: string): Promise<number> {
    return this.prisma.store.count({
      where: { managerId, deletedAt: null },
    });
  }

  async isLimitReached(
    storeId: string,
    type: LimitType,
    tier: SubscriptionTier,
  ): Promise<boolean> {
    const limits = this.getLimits(tier);
    const usage = await this.getStoreUsage(storeId, type);

    switch (type) {
      case LimitType.PRODUCTS:
        return usage >= limits.maxProducts;
      case LimitType.USERS:
        return usage >= limits.maxUsers;
      case LimitType.STORES:
        // For stores, we need managerId. This method should be used carefully for STORES.
        return false;
      default:
        return false;
    }
  }

  async isStoreLimitReached(
    managerId: string,
    tier: SubscriptionTier,
  ): Promise<boolean> {
    const limits = this.getLimits(tier);
    const usage = await this.getManagerStoreCount(managerId);
    return usage >= limits.maxStores;
  }
}
