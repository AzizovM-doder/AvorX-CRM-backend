import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CommonModule } from './common/common.module';
import { QueueModule } from './common/queue/queue.module';
import { ProductsModule } from './modules/products/products.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { AuthModule } from './modules/auth/auth.module';
import { CustomersModule } from './modules/customers/customers.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { PromoModule } from './modules/promo/promo.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ClsModule } from 'nestjs-cls';
import { AuditModule } from './modules/audit/audit.module';
import { TelegramModule } from './modules/telegram/telegram.module';
import { TelegrafModule } from 'nestjs-telegraf';
import { AIAnalyticsModule } from './modules/ai-analytics/ai-analytics.module';
import { UsersModule } from './modules/users/users.module';
import { SupplierModule } from './modules/supplier/supplier.module';
import { PurchaseOrderModule } from './modules/purchase-order/purchase-order.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ClsModule.forRoot({
      global: true,
      middleware: { mount: true },
    }),
    TelegrafModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const token = config.get('TELEGRAM_BOT_TOKEN');
        console.log(`Telegraf: Loading bot with token ${token?.substring(0, 5)}...`);
        return {
          token: token || '',
          launchOptions: {
            dropPendingUpdates: true,
          },
          middlewares: [
            async (ctx, next) => {
              try {
                await next();
              } catch (err) {
                console.error('Telegraf Middleware Error:', err);
                throw err;
              }
            }
          ]
        };
      },
    }),
    CommonModule,
    // QueueModule,
    ProductsModule,
    TransactionsModule,
    AuthModule,
    CustomersModule,
    SubscriptionsModule,
    PromoModule,
    AnalyticsModule,
    ReportsModule,
    AuditModule,
    TelegramModule,
    AIAnalyticsModule,
    UsersModule,
    SupplierModule,
    PurchaseOrderModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
