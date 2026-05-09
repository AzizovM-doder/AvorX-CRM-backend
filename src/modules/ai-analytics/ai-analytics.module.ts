import { Module } from '@nestjs/common';
import { AIAnalyticsService } from './ai-analytics.service';
import { MultiModelAIService } from './multi-model-ai.service';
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
  providers: [AIAnalyticsService, MultiModelAIService],
  exports: [AIAnalyticsService, MultiModelAIService],
})
export class AIAnalyticsModule {}
