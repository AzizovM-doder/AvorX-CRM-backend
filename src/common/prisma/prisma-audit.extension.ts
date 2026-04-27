import { Prisma } from '@prisma/client';
import { ClsService } from 'nestjs-cls';

export const auditExtension = (cls: ClsService) => {
  return Prisma.defineExtension({
    name: 'audit',
    query: {
      $allModels: {
        async update({ model, args, query }) {
          const userId = cls.get('userId');
          if (!userId || model === 'AuditLog') {
            return query(args);
          }

          // Fetch current state
          const before = await (Prisma as any).instance[model].findUnique({
            where: args.where,
          });

          const result = await query(args);

          // Log after state
          try {
            await (Prisma as any).instance.auditLog.create({
              data: {
                userId,
                action: 'UPDATE',
                entity: model.toUpperCase(),
                entityId: (args.where as any).id || before?.id || 'N/A',
                before: before as any,
                after: result as any,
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

          if (!userId || model === 'AuditLog') {
            return result;
          }

          try {
            await (Prisma as any).instance.auditLog.create({
              data: {
                userId,
                action: 'CREATE',
                entity: model.toUpperCase(),
                entityId: (result as any).id || 'N/A',
                before: null,
                after: result as any,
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
};
