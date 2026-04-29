import { Module } from '@nestjs/common';
import { PurchaseOrderController } from './purchase-order.controller';
import { PurchaseOrderService } from './purchase-order.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AIAnalyticsModule } from '../ai-analytics/ai-analytics.module';

@Module({
  imports: [AIAnalyticsModule],
  controllers: [PurchaseOrderController],
  providers: [PurchaseOrderService, PrismaService],
})
export class PurchaseOrderModule {}
