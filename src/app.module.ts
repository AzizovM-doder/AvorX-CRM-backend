import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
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
import { AIAnalyticsModule } from './modules/ai-analytics/ai-analytics.module';
import { UsersModule } from './modules/users/users.module';
import { SupplierModule } from './modules/supplier/supplier.module';
import { PurchaseOrderModule } from './modules/purchase-order/purchase-order.module';
import { TenantModule } from './modules/tenant/tenant.module';
import { SuperAdminModule } from './modules/superadmin/superadmin.module';
import { SubscriptionModule } from './modules/subscription/subscription.module';
import { RolePermissionsModule } from './modules/role-permissions/role-permissions.module';
import { DefectiveModule } from './modules/defective/defective.module';
import { ScheduleModule } from '@nestjs/schedule';
import { StoresModule } from './modules/stores/stores.module';

import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { SubscriptionGuard } from './modules/subscriptions/guards/subscription.guard';
import { TenantMiddleware } from './common/middleware/tenant.middleware';
import { JwtModule } from '@nestjs/jwt';
import { AuditLogInterceptor } from './common/interceptors/audit-log.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ClsModule.forRoot({
      global: true,
      middleware: { mount: true },
    }),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'fallback_secret',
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
    EventEmitterModule.forRoot(),
    UsersModule,
    StoresModule,
    SupplierModule,
    PurchaseOrderModule,
    TenantModule,
    ReportsModule,
    SuperAdminModule,
    SubscriptionModule,
    PromoModule,
    RolePermissionsModule,
    DefectiveModule,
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
