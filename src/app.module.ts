import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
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
import { TenantModule } from './modules/tenant/tenant.module';
import { SuperAdminModule } from './modules/superadmin/superadmin.module';
import { SubscriptionModule } from './modules/subscription/subscription.module';
import { RolePermissionsModule } from './modules/role-permissions/role-permissions.module';

import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { SubscriptionGuard } from './modules/subscriptions/guards/subscription.guard';
import { TenantMiddleware } from './common/middleware/tenant.middleware';
import { JwtModule } from '@nestjs/jwt';
import { AuditLogInterceptor } from './common/interceptors/audit-log.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ClsModule.forRoot({
      global: true,
      middleware: { mount: true },
    }),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'fallback_secret',
    }),
    TelegrafModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const token = config.get('TELEGRAM_BOT_TOKEN');
        console.log(
          `Telegraf: Loading bot with token ${token?.substring(0, 5)}...`,
        );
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
            },
          ],
        };
      },
    }),
    CommonModule,
    ProductsModule,
    TransactionsModule,
    AuthModule,
    CustomersModule,
    SubscriptionsModule,
    AnalyticsModule,
    AuditModule,
    TelegramModule,
    AIAnalyticsModule,
    UsersModule,
    SupplierModule,
    PurchaseOrderModule,
    TenantModule,
    ReportsModule,
    SuperAdminModule,
    SubscriptionModule,
    PromoModule,
    RolePermissionsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: SubscriptionGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditLogInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}
