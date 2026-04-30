import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_SUBSCRIPTION_KEY } from '../decorators/skip-subscription.decorator';
import { PrismaService } from '../../../common/prisma/prisma.service';

@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_SUBSCRIPTION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // If there's no user, let AuthGuard handle it
    if (!user) {
      return true;
    }

    // SUPERADMIN natively bypasses all subscription checks
    if (user.role === 'SUPERADMIN') {
      return true;
    }

    try {
      let targetUserId = user.id || user.userId;

      // For SELLERS, we check the subscription of their Store Manager
      if (user.role === 'SELLER' && user.storeId) {
        const store = await this.prisma.store.findUnique({
          where: { id: user.storeId },
          select: { managerId: true },
        });
        if (store) {
          targetUserId = store.managerId;
        }
      }

      // For MANAGERS without storeId in JWT, look up their managed store
      if (user.role === 'MANAGER' && !user.storeId) {
        const managedStore = await this.prisma.store.findFirst({
          where: { managerId: user.id || user.userId, deletedAt: null },
          select: { managerId: true },
        });
        if (managedStore) {
          targetUserId = managedStore.managerId;
        }
      }

      // Check if target user has an active subscription
      const activeSub = await this.prisma.subscription.findFirst({
        where: {
          userId: targetUserId,
          isActive: true,
          endsAt: {
            gte: new Date(),
          },
        },
      });

      if (!activeSub) {
        throw new ForbiddenException({
          statusCode: 403,
          message: 'Active subscription required to access this resource',
          code: 'SUBSCRIPTION_REQUIRED',
        });
      }

      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      console.error('SubscriptionGuard Error:', error);
      // Fallback to allow if something is wrong with the guard itself,
      // but in production we might want to deny. For now, let's allow
      // to avoid 500s during development.
      return true;
    }
  }
}
