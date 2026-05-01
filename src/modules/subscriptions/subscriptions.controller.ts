import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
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
import { RequestSubscriptionDto } from './dto/request-subscription.dto';
import { SubscriptionTier } from '@prisma/client';

import {
  CurrentUser,
  type UserPayload,
} from '../auth/decorators/current-user.decorator';

import { LimitsService } from './limits.service';
import { LimitType } from './constants/limits.constant';
import { PrismaService } from '../../common/prisma/prisma.service';
import { SkipSubscriptionCheck } from './decorators/skip-subscription.decorator';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SystemEvents } from '../../common/events/system-events.enum';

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
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @Get('my-limits')
  @ApiOperation({ summary: 'Гирифтани ҳолати лимитҳои тариф' })
  async getMyLimits(@CurrentUser() user: UserPayload) {
    let targetUserId = user.userId;
    const storeId = user.storeId;

    // For SELLERS, we check the subscription of their Store Manager
    if (user.role === 'SELLER' && storeId) {
      const store = await this.prisma.store.findUnique({
        where: { id: storeId },
        select: { managerId: true },
      });
      if (store) {
        targetUserId = store.managerId;
      }
    }

    const sub = await this.subscriptionsService.getActiveSubscription(
      targetUserId,
    );
    const tier = sub?.tier || 'FREE';
    const limits = this.limitsService.getLimits(tier);

    // For usage counts, use the storeId if available
    if (!storeId) {
      return {
        products: { current: 0, limit: limits.maxProducts },
        users: { current: 0, limit: limits.maxUsers },
        tier,
      };
    }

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
  async requestSubscription(
    @CurrentUser() user: UserPayload,
    @Body() body: RequestSubscriptionDto,
  ) {
    // FREE tier is instant-activated (no approval needed)
    if (body.requestedTier === SubscriptionTier.FREE) {
      // Cancel any existing pending requests before activating FREE
      const pendingRequests = await this.prisma.subscriptionRequest.findMany({
        where: { userId: user.userId, status: 'PENDING' },
      });
      if (pendingRequests.length > 0) {
        await Promise.all(
          pendingRequests.map((request) =>
            this.prisma.subscriptionRequest.update({
              where: { id: request.id },
              data: { status: 'CANCELLED' },
            }),
          ),
        );
      }

      await this.subscriptionsService.createSubscription(
        user.userId,
        SubscriptionTier.FREE,
        36500, // ~100 years — FREE never expires
      );
      return { status: 'INSTANTLY_ACTIVATED', tier: SubscriptionTier.FREE };
    }

    // Paid tiers require SuperAdmin approval
    const existing = await this.prisma.subscriptionRequest.findFirst({
      where: { userId: user.userId, status: 'PENDING' },
    });
    if (existing) {
      throw new BadRequestException('You already have a pending request.');
    }

    const request = await this.prisma.subscriptionRequest.create({
      data: {
        userId: user.userId,
        storeId: user.storeId || null,
        requestedTier: body.requestedTier,
      },
      include: {
        store: true,
        user: true,
      },
    });

    // Emit event for Telegram notification
    this.eventEmitter.emit(SystemEvents.SUBSCRIPTION_REQUEST_CREATED, {
      storeName: request.store?.name || 'Бе мағоза',
      tier: request.requestedTier,
      userName: request.user.name,
    });

    return request;
  }

  @Delete('requests/:id')
  @ApiOperation({ summary: 'Бекор кардани дархости обуна' })
  async cancelSubscriptionRequest(
    @CurrentUser() user: UserPayload,
    @Param('id') id: string,
  ) {
    const request = await this.prisma.subscriptionRequest.findUnique({
      where: { id },
    });
    if (!request) throw new NotFoundException('Request not found');
    if (request.userId !== user.userId)
      throw new ForbiddenException('Not your request');
    if (request.status !== 'PENDING')
      throw new BadRequestException('Only pending requests can be cancelled');

    return this.prisma.subscriptionRequest.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }

  @Get('requests/my')
  @ApiOperation({ summary: 'Дарёфти дархостҳои обунаи ман' })
  async getMyRequests(@CurrentUser() user: UserPayload) {
    return this.prisma.subscriptionRequest.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        requestedTier: true,
        status: true,
        rejectionReason: true,
        createdAt: true,
        store: { select: { name: true } },
      },
    });
  }
}
