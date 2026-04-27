import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { SubscriptionTier } from '@prisma/client';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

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
    // Deactivate previous active subscriptions
    await this.prisma.subscription.updateMany({
      where: { userId, isActive: true },
      data: { isActive: false },
    });

    const startsAt = new Date();
    const endsAt = new Date();
    endsAt.setDate(startsAt.getDate() + durationDays);

    return this.prisma.subscription.create({
      data: {
        userId,
        tier,
        startsAt,
        endsAt,
        isActive: true,
      },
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
