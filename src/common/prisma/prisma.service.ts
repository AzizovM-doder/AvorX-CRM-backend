import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { ConfigService } from '@nestjs/config';
import { ClsService } from 'nestjs-cls';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private pool: Pool;

  constructor(
    private readonly configService: ConfigService,
    private readonly cls: ClsService,
  ) {
    const connectionString = configService.get<string>('DATABASE_URL');
    const pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);
    super({ adapter });
    // Store pool reference for cleanup
    (this as any)._pool = pool;

    return this.extendClient();
  }

  private extendClient() {
    const cls = this.cls;

    return this.$extends({
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            console.log(`Prisma Op: ${operation} on ${model}`);
            const skipModels = [
              'Store',
              'User',
              'RolePermission',
              'SubscriptionPlan',
              'Subscription',
              'AuditLog',
              'TransactionItem',
              'PurchaseOrderItem',
            ];
            if (skipModels.includes(model)) {
              return query(args);
            }

            const tenantId = cls.get('tenantId');

            if (tenantId) {
              // Automatic filter for READ operations
              if (
                [
                  'findMany',
                  'findFirst',
                  'findUnique',
                  'count',
                  'aggregate',
                  'groupBy',
                ].includes(operation)
              ) {
                const anyArgs = args as any;
                anyArgs.where = { ...anyArgs.where, storeId: tenantId };
              }

              // Automatic injection for CREATE
              if (operation === 'create' || operation === 'createMany') {
                const anyArgs = args as any;
                if (Array.isArray(anyArgs.data)) {
                  anyArgs.data = anyArgs.data.map((item: any) => ({
                    ...item,
                    storeId: tenantId,
                  }));
                } else if (anyArgs.data) {
                  anyArgs.data = { ...anyArgs.data, storeId: tenantId };
                }
              }

              // Automatic filter for UPDATE/DELETE
              if (
                [
                  'update',
                  'updateMany',
                  'delete',
                  'deleteMany',
                  'upsert',
                ].includes(operation)
              ) {
                const anyArgs = args as any;
                anyArgs.where = { ...anyArgs.where, storeId: tenantId };
              }
            }

            return query(args);
          },
        },
      },
    }) as unknown as this;
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await (this as any)._pool.end();
  }

  /**
   * Records an audit log entry safely (never throws to the caller).
   */
  async logAudit(params: {
    action: 'CREATE' | 'UPDATE' | 'DELETE';
    entity: string;
    entityId: string;
    before?: object;
    after?: object;
  }) {
    const userId = this.cls.get<string>('userId');
    const storeId = this.cls.get<string>('tenantId');
    if (!userId) return;

    try {
      await (this.auditLog as any).create({
        data: {
          userId,
          storeId,
          action: params.action,
          entity: params.entity,
          entityId: params.entityId,
          before: params.before ?? {},
          after: params.after ?? {},
        },
      });
    } catch (e) {
      console.error('[AuditLog] Failed to write audit entry:', e);
    }
  }
}
