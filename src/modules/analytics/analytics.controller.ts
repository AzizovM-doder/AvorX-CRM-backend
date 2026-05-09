import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

import { FeatureAccessGuard } from '../auth/guards/feature.guard';
import { FeatureGate } from '../auth/decorators/feature.decorator';

@ApiTags('Аналитика')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, FeatureAccessGuard)
@FeatureGate('ANALYTICS')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('summary')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Маълумоти умумии оморӣ' })
  @ApiQuery({ name: 'storeId', required: false, type: String })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiResponse({
    status: 200,
    description: 'Маълумот бо муваффақият дарёфт шуд',
  })
  getSummary(
    @CurrentUser('storeId') defaultStoreId: string,
    @CurrentUser('role') role: string,
    @Query('storeId') queryStoreId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const storeId = queryStoreId || (role === Role.SELLER ? defaultStoreId : undefined);
    return this.analyticsService.getSummary(
      storeId,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  @Get('trends')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Тренди фурӯш вобаста ба вақт' })
  @ApiQuery({ name: 'storeId', required: false, type: String })
  @ApiQuery({ name: 'period', enum: ['day', 'month'], required: false })
  @ApiQuery({ name: 'limit', type: Number, required: false })
  @ApiResponse({ status: 200, description: 'Тренди фурӯш дарёфт шуд' })
  getTrends(
    @CurrentUser('storeId') defaultStoreId: string,
    @CurrentUser('role') role: string,
    @Query('storeId') queryStoreId?: string,
    @Query('period') period: 'day' | 'month' = 'day',
    @Query('limit') limit: number = 30,
  ) {
    const storeId = queryStoreId || (role === Role.SELLER ? defaultStoreId : undefined);
    return this.analyticsService.getTrends(
      storeId as string,
      period,
      Number(limit),
    );
  }

  @Get('top-products')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({
    summary: 'Маҳсулоти аз ҳама бештар фурӯхташуда (Top products)',
  })
  @ApiQuery({ name: 'storeId', required: false, type: String })
  getTopProducts(
    @CurrentUser('storeId') defaultStoreId: string,
    @CurrentUser('role') role: string,
    @Query('storeId') queryStoreId?: string,
    @Query('limit') limit: number = 10,
  ) {
    const storeId = queryStoreId || (role === Role.SELLER ? defaultStoreId : undefined);
    return this.analyticsService.getTopProducts(
      storeId,
      Number(limit),
    );
  }

  @Get('seller-performance')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Самаранокии фурӯшандагон' })
  @ApiQuery({ name: 'storeId', required: false, type: String })
  getSellerPerformance(
    @CurrentUser('storeId') defaultStoreId: string,
    @CurrentUser('role') role: string,
    @Query('storeId') queryStoreId?: string,
  ) {
    const storeId = queryStoreId || (role === Role.SELLER ? defaultStoreId : undefined);
    return this.analyticsService.getSellerPerformance(storeId);
  }

  @Get('managed-stores')
  @Roles(Role.MANAGER)
  @ApiOperation({
    summary: 'Омори мағозаҳои таҳти идора',
    description: 'Дарёфти омори имрӯза (фурӯш, амалиётҳо, камбуди мол) барои ҳамаи мағозаҳои таҳти идораи менеҷер.',
  })
  @ApiResponse({
    status: 200,
    description: 'Омори мағозаҳо бо муваффақият дарёфт шуд',
  })
  getManagedStores(@CurrentUser('userId') userId: string) {
    return this.analyticsService.getManagedStoresSummary(userId);
  }

  @Get('dashboard-stats')
  @Roles(Role.MANAGER, Role.SELLER)
  @ApiOperation({ summary: 'Омори панели идоракунӣ барои мағозаи интихобшуда' })
  @ApiQuery({ name: 'storeId', required: true, type: String })
  getDashboardStats(
    @CurrentUser('storeId') userStoreId: string,
    @CurrentUser('role') role: string,
    @Query('storeId') queryStoreId: string,
  ) {
    const storeId = queryStoreId || userStoreId;
    return this.analyticsService.getDashboardStats(storeId);
  }
}
