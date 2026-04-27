import { Module } from '@nestjs/common';
import { AIAnalyticsService } from './ai-analytics.service';
import { AIAnalyticsController } from './ai-analytics.controller';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [
    /*
    BullModule.registerQueue({
      name: 'AI_ANALYTICS_QUEUE',
    }),
    */
  ],
  controllers: [AIAnalyticsController],
  providers: [AIAnalyticsService],
  exports: [AIAnalyticsService],
})
export class AIAnalyticsModule {}
