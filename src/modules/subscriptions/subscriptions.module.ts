import { Module, Global, OnModuleInit } from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionGuard } from './guards/subscription.guard';
import { BullModule } from '@nestjs/bullmq';
import { SubscriptionProcessor } from './jobs/subscription.processor';

@Global()
@Module({
  imports: [
    /* BullModule.registerQueue({
      name: 'subscriptions',
    }), */
  ],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, SubscriptionGuard],
  exports: [SubscriptionsService, SubscriptionGuard],
})
export class SubscriptionsModule {}
