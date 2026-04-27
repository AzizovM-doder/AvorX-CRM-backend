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
    if (!userId) return;

    try {
      await this.auditLog.create({
        data: {
          userId,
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
