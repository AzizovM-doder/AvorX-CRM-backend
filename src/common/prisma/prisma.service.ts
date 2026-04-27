import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';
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
  private extended: any;

  constructor(configService: ConfigService, private readonly cls: ClsService) {
    const connectionString = configService.get<string>('DATABASE_URL');
    const pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);

    super({ adapter });
    this.pool = pool;

    this.extended = this.$extends({
      query: {
        $allModels: {
          // Soft Delete logic
          async delete({ model, args }) {
            return (this as any)[model].update({
              ...args,
              data: { deletedAt: new Date() },
            });
          },
          async deleteMany({ model, args }) {
            return (this as any)[model].updateMany({
              ...args,
              data: { deletedAt: new Date() },
            });
          },
          
          // Audit Log logic
          async update({ model, args, query }) {
            const userId = cls.get('userId');
            if (!userId || model === 'AuditLog') return query(args);

            const before = await (this as any)[model].findUnique({
              where: (args as any).where,
            });

            const result = await query(args);

            try {
              await (this as any).auditLog.create({
                data: {
                  userId,
                  action: 'UPDATE',
                  entity: model.toUpperCase(),
                  entityId: (args as any).where?.id || before?.id || 'N/A',
                  before: before || {},
                  after: result || {},
                },
              });
            } catch (e) {
              console.error('Audit update log failed', e);
            }
            return result;
          },

          async create({ model, args, query }) {
            const userId = cls.get('userId');
            const result = await query(args);
            if (!userId || model === 'AuditLog') return result;

            try {
              await (this as any).auditLog.create({
                data: {
                  userId,
                  action: 'CREATE',
                  entity: model.toUpperCase(),
                  entityId: (result as any).id || 'N/A',
                  before: {},
                  after: result || {},
                },
              });
            } catch (e) {
              console.error('Audit create log failed', e);
            }
            return result;
          },
        },
      },
    });

    return new Proxy(this, {
      get: (target, prop) => target.extended[prop] ?? target[prop],
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end();
  }
}
