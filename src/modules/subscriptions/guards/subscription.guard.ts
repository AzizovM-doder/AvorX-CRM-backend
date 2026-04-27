import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SubscriptionsService } from '../subscriptions.service';
import { SUBSCRIPTION_TIER_KEY } from '../decorators/subscription-tier.decorator';
import { SubscriptionTier } from '@prisma/client';

@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private subscriptionsService: SubscriptionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredTier = this.reflector.getAllAndOverride<SubscriptionTier>(
      SUBSCRIPTION_TIER_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredTier) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user) {
      return false;
    }

    const subscription = await this.subscriptionsService.getActiveSubscription(
      user.id,
    );

    if (!subscription) {
      // If no subscription, only FREE tier requirements are met (assuming FREE is 0)
      if (requiredTier === SubscriptionTier.FREE) return true;
      throw new ForbiddenException(
        'Для доступа к этой функции требуется активная подписка',
      );
    }

    const isAllowed = this.subscriptionsService.compareTiers(
      subscription.tier,
      requiredTier,
    );

    if (!isAllowed) {
      throw new ForbiddenException(
        `Эта функция доступна только в тарифном плане ${requiredTier} и выше`,
      );
    }

    return true;
  }
}
