import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { SubscriptionTier } from '@prisma/client';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

// Maps each tier to the feature names that should be enabled
export const TIER_FEATURES: Record<SubscriptionTier, string[]> = {
  [SubscriptionTier.FREE]: ['POS', 'INVENTORY', 'CUSTOMERS'],
  [SubscriptionTier.LITE]: ['POS', 'INVENTORY', 'CUSTOMERS', 'SUPPLIERS'],
  [SubscriptionTier.LITE_PLUS]: ['POS', 'INVENTORY', 'CUSTOMERS', 'SUPPLIERS', 'PROCUREMENT', 'PROMO'],
  [SubscriptionTier.PRO]: ['POS', 'INVENTORY', 'CUSTOMERS', 'SUPPLIERS', 'PROCUREMENT', 'PROMO', 'ANALYTICS', 'REPORTS', 'AI_CHAT'],
  [SubscriptionTier.MAX]: ['POS', 'INVENTORY', 'CUSTOMERS', 'SUPPLIERS', 'PROCUREMENT', 'PROMO', 'ANALYTICS', 'REPORTS', 'AI_CHAT', 'USERS'],
};

@Injectable()
export class SubscriptionsService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    // @InjectQueue('subscriptions') private subscriptionQueue: Queue,
  ) {}

  async onModuleInit() {
    /* 
    await this.subscriptionQueue.add(
      'deactivate-expired',
      {},
      {
        repeat: { pattern: '0 0 * * *' },
        jobId: 'daily-deactivation-check',
      },
    );
    */
  }

  async getActiveSubscription(userId: string) {
    return this.prisma.subscription.findFirst({
      where: {
        userId,
        isActive: true,
        endsAt: { gte: new Date() },
      },
      orderBy: { startsAt: 'desc' },
    });
  }

  async createSubscription(
    userId: string,
    tier: SubscriptionTier,
    durationDays: number,
  ) {
    const startsAt = new Date();
    const endsAt = new Date();
    endsAt.setDate(startsAt.getDate() + durationDays);

    const sub = await this.prisma.$transaction(async (tx) => {
      // Deactivate previous active subscriptions
      await tx.subscription.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      return tx.subscription.create({
        data: {
          userId,
          tier,
          startsAt,
          endsAt,
          isActive: true,
        },
      });
    });

    // Sync feature access for the new tier (outside tx — non-critical)
    await this.syncFeatureAccess(userId, tier);

    return sub;
  }

  /**
   * Syncs FeatureAccess rows for a user based on their subscription tier.
   * Disables features not in the current tier and enables those that are.
   */
  async syncFeatureAccess(userId: string, tier: SubscriptionTier) {
    const allowedFeatures = TIER_FEATURES[tier] || [];

    // Get the user's storeId — try assigned store, then managed store
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { storeId: true, managedStores: { take: 1, select: { id: true } } },
    });
    const storeId = user?.storeId || user?.managedStores[0]?.id;

    if (!storeId) {
      // User has no store — skip feature access sync until they get one
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      // Get all existing feature access rows for this user AND store
      const existing = await tx.featureAccess.findMany({
        where: { userId, storeId },
      });

      const existingMap = new Map(existing.map((f) => [`${f.storeId}:${f.feature}`, f]));

      // Disable features not in the current tier for this store
      for (const f of existing) {
        if (!allowedFeatures.includes(f.feature)) {
          await tx.featureAccess.update({
            where: { id: f.id },
            data: { enabled: false },
          });
        }
      }

      // Enable or create features for the current tier
      for (const feature of allowedFeatures) {
        const key = `${storeId}:${feature}`;
        if (existingMap.has(key)) {
          await tx.featureAccess.update({
            where: { id: existingMap.get(key)!.id },
            data: { enabled: true },
          });
        } else {
          await tx.featureAccess.create({
            data: {
              userId,
              storeId,
              feature,
              enabled: true,
            },
          });
        }
      }
    });
  }

  async getUserFeatureAccess(userId: string) {
    return this.prisma.featureAccess.findMany({
      where: { userId },
    });
  }

  // Helper to check if current tier is sufficient
  compareTiers(current: SubscriptionTier, required: SubscriptionTier): boolean {
    const TIER_ORDER = {
      [SubscriptionTier.FREE]: 0,
      [SubscriptionTier.LITE]: 1,
      [SubscriptionTier.LITE_PLUS]: 2,
      [SubscriptionTier.PRO]: 3,
      [SubscriptionTier.MAX]: 4,
    };

    return TIER_ORDER[current] >= TIER_ORDER[required];
  }
}
