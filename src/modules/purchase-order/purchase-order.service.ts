import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { POStatus, Prisma } from '@prisma/client';

import { AIAnalyticsService } from '../ai-analytics/ai-analytics.service';

@Injectable()
export class PurchaseOrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiAnalytics: AIAnalyticsService,
  ) {}

  async findAll(storeId: string) {
    return this.prisma.purchaseOrder.findMany({
      where: { storeId },
      include: { supplier: true, items: { include: { product: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, storeId: string) {
    const po = await this.prisma.purchaseOrder.findFirst({
      where: { id, storeId },
      include: { supplier: true, items: { include: { product: true } } },
    });
    if (!po) throw new NotFoundException('Purchase Order not found');
    return po;
  }

  async create(
    storeId: string,
    data: {
      supplierId: string;
      idempotencyKey: string;
      items: { productId: string; quantity: number; costPrice: number }[];
    },
  ) {
    // Idempotency check
    const existing = await this.prisma.purchaseOrder.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      include: { items: true },
    });
    if (existing) return existing;

    const totalAmount = data.items.reduce(
      (sum, item) => sum + Number(item.quantity) * Number(item.costPrice),
      0,
    );

    return this.prisma.purchaseOrder.create({
      data: {
        idempotencyKey: data.idempotencyKey,
        storeId,
        supplierId: data.supplierId,
        totalAmount,
        status: POStatus.DRAFT,
        items: {
          create: data.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            costPrice: item.costPrice,
          })),
        },
      },
      include: { items: true },
    });
  }

  async update(
    id: string,
    storeId: string,
    data: {
      supplierId?: string;
      items?: { productId: string; quantity: number; costPrice: number }[];
    },
  ) {
    const po = await this.findOne(id, storeId);
    if (po.status !== POStatus.DRAFT) {
      throw new BadRequestException(
        'Only DRAFT purchase orders can be updated',
      );
    }

    const supplierId = data.supplierId ?? po.supplierId;
    const items = data.items ?? po.items;

    const totalAmount = items.reduce(
      (sum, item) => sum + Number(item.quantity) * Number(item.costPrice),
      0,
    );

    return this.prisma.$transaction(async (tx) => {
      if (data.items) {
        await tx.purchaseOrderItem.deleteMany({ where: { poId: id } });
      }
      
      return tx.purchaseOrder.update({
        where: { id },
        data: {
          supplierId,
          totalAmount,
          items: data.items ? {
            create: data.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              costPrice: item.costPrice,
            })),
          } : undefined,
        },
        include: { items: true },
      });
    });
  }

  async remove(id: string, storeId: string) {
    const po = await this.findOne(id, storeId);
    if (po.status === POStatus.RECEIVED) {
      throw new BadRequestException(
        'Cannot delete a RECEIVED purchase order. Use RETURN instead.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.purchaseOrderItem.deleteMany({ where: { poId: id } });
      return tx.purchaseOrder.delete({ where: { id } });
    });
  }

  async updateStatus(
    id: string,
    storeId: string,
    status: POStatus,
    userId: string,
  ) {
    const po = await this.findOne(id, storeId);

    if (po.status === POStatus.RECEIVED || po.status === POStatus.CANCELLED) {
      throw new BadRequestException(`PO is already ${po.status}`);
    }

    if (status === POStatus.RECEIVED) {
      return this.prisma.$transaction(async (tx) => {
        // 1. Update PO status
        const updatedPo = await tx.purchaseOrder.update({
          where: { id },
          data: { status },
        });

        // 2. Increase Product quantity
        for (const item of po.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { quantity: { increment: item.quantity } },
          });
        }

        // 3. Increase Supplier debt
        await tx.supplier.update({
          where: { id: po.supplierId },
          data: { totalDebt: { increment: po.totalAmount } },
        });

        // 4. Audit Log
        await tx.auditLog.create({
          data: {
            userId,
            storeId,
            action: 'RECEIVE_PO',
            entity: 'PURCHASE_ORDER',
            entityId: id,
            before: po as any,
            after: updatedPo as any,
          },
        });

        return updatedPo;
      });
    }

    // For other statuses, just update
    return this.prisma.purchaseOrder.update({
      where: { id },
      data: { status },
    });
  }

  /**
   * Generates draft Purchase Orders based on AI suggestions.
   */
  async generateDraftsFromAI(storeId: string) {
    const suggestions = await this.aiAnalytics.getSuggestedOrders(storeId);
    const supplierIds = Object.keys(suggestions);
    const createdPOs: any[] = [];

    const today = new Date().toISOString().split('T')[0];

    for (const supplierId of supplierIds) {
      if (supplierId === 'unassigned') continue;

      const items = suggestions[supplierId];
      const idempotencyKey = `AI_SUGGEST_${storeId}_${supplierId}_${today}`;

      // Create a draft PO for this supplier
      const po = await this.create(storeId, {
        supplierId,
        idempotencyKey,
        items: items.map(item => ({
          productId: item.productId,
          quantity: item.suggestedQuantity,
          costPrice: item.costPrice,
        })),
      });

      createdPOs.push(po);
    }

    return createdPOs;
  }
}
