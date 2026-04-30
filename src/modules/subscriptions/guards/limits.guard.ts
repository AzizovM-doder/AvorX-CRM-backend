import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LimitsService } from '../limits.service';
import { SubscriptionsService } from '../subscriptions.service';
import { LIMIT_KEY } from '../decorators/check-limit.decorator';
import { LimitType } from '../constants/limits.constant';
import { PrismaService } from '../../../common/prisma/prisma.service';

@Injectable()
export class LimitsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private limitsService: LimitsService,
    private subscriptionsService: SubscriptionsService,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const limitType = this.reflector.getAllAndOverride<LimitType>(LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!limitType) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user) return false;

    // SuperAdmin is bypass limits
    if (user.role === 'SUPERADMIN') return true;

    // Resolve storeId — for managers without storeId in JWT, look up their managed store
    let storeId = user.storeId;
    if (!storeId && user.role === 'MANAGER') {
      const managedStore = await this.prisma.store.findFirst({
        where: { managerId: user.id || user.userId, deletedAt: null },
        select: { id: true },
      });
      storeId = managedStore?.id || null;
    }

    if (!storeId) {
      throw new ForbiddenException('Мағоза ёфт нашуд');
    }

    // 1. Get the store and its manager
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { managerId: true },
    });

    if (!store) {
      throw new ForbiddenException('Мағоза ёфт нашуд');
    }

    // 2. Get manager's active subscription
    const subscription = await this.subscriptionsService.getActiveSubscription(
      store.managerId,
    );

    const tier = subscription?.tier || 'FREE';

    // 3. Check limit
    const isReached = await this.limitsService.isLimitReached(
      storeId,
      limitType,
      tier,
    );

    if (isReached) {
      throw new ForbiddenException(
        `Шумо ба лимити тарифи худ расидед (${limitType}). Лутфан тарифи худро нав кунед.`,
      );
    }

    return true;
  }
}
