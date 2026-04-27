import { Module } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { TelegramUpdate } from './telegram.update';
import { AnalyticsModule } from '../analytics/analytics.module';
import { ProductsModule } from '../products/products.module';

@Module({
  imports: [AnalyticsModule, ProductsModule],
  providers: [TelegramService, TelegramUpdate],
  exports: [TelegramService],
})
export class TelegramModule {}
