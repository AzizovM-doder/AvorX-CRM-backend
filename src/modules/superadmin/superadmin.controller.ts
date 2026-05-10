import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Query,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateStoreDto, UpdateStoreDto } from './dto/store-management.dto';
import { ChangeSubscriptionTierDto } from './dto/subscription-management.dto';
import { RejectRequestDto } from '../subscriptions/dto/reject-request.dto';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

import { EventEmitter2 } from '@nestjs/event-emitter';
import { SystemEvents } from '../../common/events/system-events.enum';

@Controller('superadmin')
@ApiTags('Администратори Платформа')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPERADMIN)
export class SuperAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @Get('stats')
  @ApiOperation({
    summary: 'Омори умумии платформа',
    description: 'Дарёфти омори глобалӣ дар бораи ҳамаи мағозаҳо, корбарон, транзаксияҳо ва ҳаҷми умумии фурӯш дар платформа.',
  })
  @ApiResponse({
    status: 200,
    description: 'Омори платформа бо муваффақият дарёфт шуд',
  })
  async getPlatformStats() {
    const [totalStores, totalUsers, totalTransactions] = await Promise.all([
      this.prisma.store.count(),
      this.prisma.user.count(),
      this.prisma.transaction.count(),
    ]);

    const volume = await this.prisma.transaction.aggregate({
      _sum: {
        totalAmount: true,
      },
    });

    return {
      stores: totalStores,
      users: totalUsers,
      transactions: totalTransactions,
      totalVolume: volume._sum.totalAmount || 0,
    };
  }

  @Get('stores')
  @ApiOperation({
    summary: 'Рӯйхати ҳамаи мағозаҳо',
    description: 'Дарёфти рӯйхати пурраи мағозаҳо дар платформа бо маълумот дар бораи менеҷерон ва нишондиҳандаҳо.',
  })
  @ApiResponse({
    status: 200,
    description: 'Рӯйхати мағозаҳо бо муваффақият дарёфт шуд',
  })
  async findAllStores(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
  ) {
    const [items, total] = await Promise.all([
      this.prisma.store.findMany({
        skip: skip ? parseInt(skip) : 0,
        take: take ? parseInt(take) : 20,
        include: {
          manager: {
            select: {
              name: true,
              phone: true,
            },
          },
          _count: {
            select: {
              transactions: true,
              sellers: true,
            },
          },
        },
        orderBy: { id: 'desc' },
      }),
      this.prisma.store.count(),
    ]);

    return { items, total };
  }

  @Post('stores')
  @ApiOperation({
    summary: 'Эҷод кардани мағозаи нав',
    description: 'Бақайдгирии мағозаи нав ва таъини менеҷер ба он.',
  })
  @ApiResponse({
    status: 201,
    description: 'Мағоза муваффақона эҷод карда шуд',
  })
  @ApiResponse({
    status: 404,
    description: 'Менеҷер бо ин рақами телефон ёфт нашуд',
  })
  async createStore(@Body() dto: CreateStoreDto) {
    // 1. Find or create manager by phone
    const manager = await this.prisma.user.findUnique({
      where: { phone: dto.managerPhone },
    });

    if (!manager) {
      // In a real SaaS, we would generate a temp password and send SMS
      throw new NotFoundException(
        'Manager with this phone not found. Please create user first.',
      );
    }

    // 2. Create the store
    const store = await this.prisma.store.create({
      data: {
        name: dto.name,
        managerId: manager.id,
      },
    });

    // 3. Assign store to manager if not assigned
    await this.prisma.user.update({
      where: { id: manager.id },
      data: { storeId: store.id },
    });

    return store;
  }

  @Patch('stores/:id')
  @ApiOperation({
    summary: 'Навсозии маълумоти мағоза',
    description: 'Иваз кардани ном ё ҳолати фаъолияти мағоза.',
  })
  @ApiResponse({
    status: 200,
    description: 'Маълумоти мағоза нав карда шуд',
  })
  async updateStore(@Param('id') id: string, @Body() dto: UpdateStoreDto) {
    return this.prisma.store.update({
      where: { id },
      data: {
        name: dto.name,
        // Soft delete logic can be expanded here
        deletedAt: dto.isActive === false ? new Date() : null,
      },
    });
  }

  @Get('analytics/revenue')
  @ApiOperation({ summary: 'Аналитикаи даромад (30 рӯзи охир)' })
  async getRevenueAnalytics() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const transactions = await this.prisma.transaction.findMany({
      where: {
        createdAt: {
          gte: thirtyDaysAgo,
        },
      },
      select: {
        createdAt: true,
        totalAmount: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    const dailyRevenue: Record<string, number> = {};

    transactions.forEach((t) => {
      const dateStr = t.createdAt.toISOString().split('T')[0];
      if (!dailyRevenue[dateStr]) {
        dailyRevenue[dateStr] = 0;
      }
      dailyRevenue[dateStr] += Number(t.totalAmount);
    });

    const data = Object.keys(dailyRevenue).map((date) => ({
      date,
      revenue: dailyRevenue[date],
    }));

    return data;
  }

  @Get('analytics/top-stores')
  @ApiOperation({ summary: 'Мағозаҳои беҳтарин аз рӯи даромад' })
  async getTopStores() {
    const storeStats = await this.prisma.transaction.groupBy({
      by: ['storeId'],
      _sum: {
        totalAmount: true,
      },
      _count: {
        id: true,
      },
      orderBy: {
        _sum: {
          totalAmount: 'desc',
        },
      },
      take: 10,
    });

    // Remove any null storeIds
    const validStats = storeStats.filter((s) => s.storeId !== null);
    const storeIds = validStats.map((s) => s.storeId);

    const stores = await this.prisma.store.findMany({
      where: { id: { in: storeIds } },
      select: { id: true, name: true },
    });

    const storeMap = stores.reduce(
      (acc, s) => {
        acc[s.id] = s.name;
        return acc;
      },
      {} as Record<string, string>,
    );

    return validStats.map((s) => ({
      storeId: s.storeId,
      name: storeMap[s.storeId] || 'Unknown Store',
      revenue: s._sum.totalAmount || 0,
      transactions: s._count.id,
    }));
  }

  @Get('subscription-requests')
  @ApiOperation({ summary: 'Дархостҳои обуна' })
  async getSubscriptionRequests() {
    return this.prisma.subscriptionRequest.findMany({
      include: {
        user: { select: { name: true, phone: true } },
        store: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Patch('subscription-requests/:id/approve')
  @ApiOperation({
    summary: 'Тасдиқи дархости обуна',
    description: 'Тасдиқи дархости корбар барои гузаштан ба нақшаи нави обуна ва фаъол кардани имтиёзҳои он.',
  })
  @ApiResponse({
    status: 200,
    description: 'Дархост тасдиқ шуд ва обуна фаъол гардид',
  })
  @ApiResponse({
    status: 400,
    description: 'Дархост аллакай коркард шудааст ё нопурра аст',
  })
  async approveSubscriptionRequest(@Param('id') id: string) {
    const request = await this.prisma.subscriptionRequest.findUnique({
      where: { id },
    });
    if (!request) throw new NotFoundException('Request not found');
    if (request.status !== 'PENDING')
      throw new BadRequestException('Request already processed');

    // Activate the exact requested plan
    if (!request.requestedTier) {
      throw new BadRequestException('Request has no tier specified — cannot approve');
    }

    await this.prisma.subscriptionRequest.update({
      where: { id },
      data: { status: 'APPROVED' },
    });

    // Use the service method to avoid duplicating deactivation + sync logic
    const sub = await this.subscriptionsService.createSubscription(
      request.userId,
      request.requestedTier,
      30,
    );

    // Notify user via Telegram
    this.eventEmitter.emit(SystemEvents.SUBSCRIPTION_STATUS_CHANGED, {
      userId: request.userId,
      status: 'APPROVED',
      tier: request.requestedTier,
    });

    return sub;
  }

  @Patch('subscription-requests/:id/reject')
  @ApiOperation({ summary: 'Рад кардани дархости обуна' })
  async rejectSubscriptionRequest(
    @Param('id') id: string,
    @Body() body: RejectRequestDto,
  ) {
    const request = await this.prisma.subscriptionRequest.findUnique({
      where: { id },
    });
    if (!request) throw new NotFoundException('Request not found');
    if (request.status !== 'PENDING')
      throw new BadRequestException('Request already processed');

    const result = await this.prisma.subscriptionRequest.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectionReason: body.rejectionReason || null,
      },
    });

    // Notify user via Telegram
    if (request) {
      this.eventEmitter.emit(SystemEvents.SUBSCRIPTION_STATUS_CHANGED, {
        userId: request.userId,
        status: 'REJECTED',
        reason: body.rejectionReason,
      });
    }

    return result;
  }

  @Get('subscriptions')
  @ApiOperation({ summary: 'Рӯйхати ҳамаи обунаҳо' })
  async getAllSubscriptions() {
    return this.prisma.subscription.findMany({
      where: { isActive: true },
      include: {
        user: { select: { name: true, phone: true, role: true, storeId: true } },
      },
      orderBy: { startsAt: 'desc' },
    });
  }

  @Patch('subscriptions/:id')
  @ApiOperation({ summary: 'Иваз кардани тариқи обуна' })
  async changeSubscriptionTier(
    @Param('id') id: string,
    @Body() body: ChangeSubscriptionTierDto,
  ) {
    const sub = await this.prisma.subscription.findUnique({ where: { id } });
    if (!sub) throw new NotFoundException('Subscription not found');

    // Deactivate any other active subscriptions for this user to avoid orphans
    await this.prisma.subscription.updateMany({
      where: { userId: sub.userId, isActive: true, id: { not: id } },
      data: { isActive: false },
    });

    const durationDays = body.durationDays || 30;

    const startsAt = new Date();
    const endsAt = new Date();
    endsAt.setDate(startsAt.getDate() + durationDays);

    const updated = await this.prisma.subscription.update({
      where: { id },
      data: {
        tier: body.tier,
        startsAt,
        endsAt,
        isActive: true,
      },
    });

    // Sync feature access for the new tier
    await this.subscriptionsService.syncFeatureAccess(sub.userId, body.tier);

    return updated;
  }

  @Get('audit-log')
  @ApiOperation({ summary: 'Таърихи амалҳо (Audit Logs)' })
  async getAuditLogs(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
  ) {
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        skip: skip ? parseInt(skip) : 0,
        take: take ? parseInt(take) : 50,
        include: {
          user: { select: { name: true, phone: true } },
          store: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count(),
    ]);

    return { items, total };
  }

  @Get('settings')
  @ApiOperation({ summary: 'Танзимоти платформа' })
  async getSettings() {
    // In a real app, this would be a separate PlatformSettings model
    return {
      platformName: 'AvorX Industrial CRM',
      maintenanceMode: false,
      allowNewRegistrations: true,
      defaultTrialDays: 14,
      supportEmail: 'support@avorx.com',
      version: 'v3.2.0-beta',
    };
  }
}
