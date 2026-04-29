import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { ActivateSubscriptionDto } from './dto/subscription.dto';

import {
  CurrentUser,
  type UserPayload,
} from '../auth/decorators/current-user.decorator';

import { LimitsService } from './limits.service';
import { LimitType } from './constants/limits.constant';
import { PrismaService } from '../../common/prisma/prisma.service';
import { SkipSubscriptionCheck } from './decorators/skip-subscription.decorator';

@ApiTags('Обунаҳо')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@SkipSubscriptionCheck()
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(
    private readonly subscriptionsService: SubscriptionsService,
    private readonly limitsService: LimitsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('my-limits')
  @ApiOperation({ summary: 'Гирифтани ҳолати лимитҳои тариф' })
  async getMyLimits(@CurrentUser() user: UserPayload) {
    const storeId = user.storeId;
    if (!storeId) return null;

    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { managerId: true },
    });

    if (!store) {
      return {
        products: { current: 0, limit: 0 },
        users: { current: 0, limit: 0 },
        tier: 'FREE',
      };
    }

    const sub = await this.subscriptionsService.getActiveSubscription(
      store.managerId,
    );
    const tier = sub?.tier || 'FREE';
    const limits = this.limitsService.getLimits(tier);

    const productsCount = await this.limitsService.getStoreUsage(
      storeId,
      LimitType.PRODUCTS,
    );
    const usersCount = await this.limitsService.getStoreUsage(
      storeId,
      LimitType.USERS,
    );

    return {
      products: { current: productsCount, limit: limits.maxProducts },
      users: { current: usersCount, limit: limits.maxUsers },
      tier,
    };
  }

  @Get('current')
  @ApiOperation({ summary: 'Маълумот дар бораи обунаи ҷорӣ' })
  @ApiResponse({
    status: 200,
    description: 'Ҳолати обуна ва дастрасӣ ба функсияҳо',
  })
  async getCurrent(@CurrentUser() user: UserPayload) {
    let targetUserId = user.userId;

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

    let sub =
      await this.subscriptionsService.getActiveSubscription(targetUserId);

    // If no active subscription found, default to FREE tier
    if (!sub) {
      sub = {
        id: 'default-free-sub',
        userId: targetUserId,
        tier: 'FREE',
        isActive: true,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000), // 100 years
      } as any;
    }

    const features =
      await this.subscriptionsService.getUserFeatureAccess(targetUserId);

    return {
      subscription: sub,
      features: features,
    };
  }

  @Post('activate-mock')
  @ApiOperation({ summary: 'Фаъолсозии обуна (Тестӣ)' })
  @ApiResponse({ status: 201, description: 'Обуна муваффақона фаъол шуд' })
  async activateMock(
    @CurrentUser() user: UserPayload,
    @Body() body: ActivateSubscriptionDto,
  ) {
    return this.subscriptionsService.createSubscription(
      user.userId,
      body.tier,
      body.days,
    );
  }

  @Post('requests')
  @ApiOperation({ summary: 'Ирсоли дархости нав барои обуна' })
  async requestSubscription(@CurrentUser() user: UserPayload) {
    const existing = await this.prisma.subscriptionRequest.findFirst({
      where: { userId: user.userId, status: 'PENDING' },
    });
    if (existing) {
      throw new Error('You already have a pending request.');
    }

    return this.prisma.subscriptionRequest.create({
      data: {
        userId: user.userId,
        storeId: user.storeId || null,
      },
    });
  }

  @Get('requests/my')
  @ApiOperation({ summary: 'Дарёфти дархостҳои обунаи ман' })
  async getMyRequests(@CurrentUser() user: UserPayload) {
    return this.prisma.subscriptionRequest.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
