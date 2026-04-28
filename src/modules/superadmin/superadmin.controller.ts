import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateStoreDto, UpdateStoreDto } from './dto/store-management.dto';

@Controller('superadmin')
@ApiTags('Администратори Платформа')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPERADMIN)
export class SuperAdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Омори умумии платформа' })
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
  @ApiOperation({ summary: 'Рӯйхати ҳамаи мағозаҳо' })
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
  @ApiOperation({ summary: 'Эҷод кардани мағозаи нав' })
  async createStore(@Body() dto: CreateStoreDto) {
    // 1. Find or create manager by phone
    const manager = await this.prisma.user.findUnique({
      where: { phone: dto.managerPhone },
    });

    if (!manager) {
      // In a real SaaS, we would generate a temp password and send SMS
      throw new Error(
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
  @ApiOperation({ summary: 'Навсозии маълумоти мағоза' })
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
    return (this.prisma as any).subscriptionRequest.findMany({
      include: {
        user: { select: { name: true, phone: true } },
        store: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Patch('subscription-requests/:id/approve')
  @ApiOperation({ summary: 'Тасдиқи дархости обуна' })
  async approveSubscriptionRequest(@Param('id') id: string) {
    const request = await (this.prisma as any).subscriptionRequest.findUnique({
      where: { id },
    });
    if (!request) throw new Error('Request not found');
    if (request.status !== 'PENDING')
      throw new Error('Request already processed');

    await (this.prisma as any).subscriptionRequest.update({
      where: { id },
      data: { status: 'APPROVED' },
    });

    const endsAt = new Date();
    endsAt.setFullYear(2099);

    return (this.prisma as any).subscription.create({
      data: {
        userId: request.userId,
        tier: 'MAX',
        isActive: true,
        endsAt,
      },
    });
  }

  @Patch('subscription-requests/:id/reject')
  @ApiOperation({ summary: 'Рад кардани дархости обуна' })
  async rejectSubscriptionRequest(@Param('id') id: string) {
    return (this.prisma as any).subscriptionRequest.update({
      where: { id },
      data: { status: 'REJECTED' },
    });
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Таърихи амалҳо (Audit Logs)' })
  async getAuditLogs(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
  ) {
    const [items, total] = await Promise.all([
      (this.prisma as any).auditLog.findMany({
        skip: skip ? parseInt(skip) : 0,
        take: take ? parseInt(take) : 50,
        include: {
          user: { select: { name: true, phone: true } },
          store: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      (this.prisma as any).auditLog.count(),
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
