import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RequireRole } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

import { FeatureAccessGuard } from '../auth/guards/feature.guard';
import { FeatureGate } from '../auth/decorators/feature.decorator';

@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, FeatureAccessGuard)
@FeatureGate('ANALYTICS')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('summary')
  @RequireRole(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Маълумоти умумии оморӣ' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Маълумот бо муваффақият дарёфт шуд' })
  getSummary(
    @CurrentUser('storeId') storeId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsService.getSummary(
      storeId,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  @Get('trends')
  @RequireRole(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Тренди фурӯш вобаста ба вақт' })
  @ApiQuery({ name: 'period', enum: ['day', 'month'], required: false })
  @ApiQuery({ name: 'limit', type: Number, required: false })
  @ApiResponse({ status: 200, description: 'Тренди фурӯш дарёфт шуд' })
  getTrends(
    @CurrentUser('storeId') storeId: string,
    @Query('period') period: 'day' | 'month' = 'day',
    @Query('limit') limit: number = 30,
  ) {
    return this.analyticsService.getTrends(storeId, period, Number(limit));
  }

  @Get('top-products')
  @RequireRole(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Top selling products' })
  getTopProducts(
    @CurrentUser('storeId') storeId: string,
    @Query('limit') limit: number = 10,
  ) {
    return this.analyticsService.getTopProducts(storeId, Number(limit));
  }

  @Get('seller-performance')
  @RequireRole(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Sales by seller' })
  getSellerPerformance(@CurrentUser('storeId') storeId: string) {
    return this.analyticsService.getSellerPerformance(storeId);
  }
}
