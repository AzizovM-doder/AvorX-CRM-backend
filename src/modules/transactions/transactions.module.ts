import { Module } from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { TransactionsController } from './transactions.controller';
import { ProductsModule } from '../products/products.module';
import { PromoModule } from '../promo/promo.module';
// import { TelegramModule } from '../telegram/telegram.module';
import { TelegramService } from '../telegram/telegram.service';

@Module({
  imports: [ProductsModule, PromoModule],
  providers: [
    TransactionsService,
    {
      provide: TelegramService,
      useValue: { notifyStoreManagers: () => Promise.resolve() },
    },
  ],
  controllers: [TransactionsController],
  exports: [TransactionsService],
})
export class TransactionsModule {}
