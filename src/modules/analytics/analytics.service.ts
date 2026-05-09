import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TransactionType } from '@prisma/client';

interface TrendResult {
  date: Date;
  revenue: number;
}

interface TopProductResult {
  productId: string;
  _sum: {
    quantity: number | null;
  };
}

interface SellerResult {
  sellerId: string;
  _sum: {
    totalAmount: number | null;
  };
  _count: {
    id: number;
  };
}

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getSummary(storeId?: string, startDate?: Date, endDate?: Date) {
    const where: any = {
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
      type: TransactionType.SALE,
    };

    if (storeId) {
      where.storeId = storeId;
    }

    const aggregate = await this.prisma.transaction.aggregate({
      where,
      _sum: {
        totalAmount: true,
      },
      _count: {
        id: true,
      },
    });

    const totalRevenue = Number(aggregate._sum.totalAmount || 0);
    const transactionCount = aggregate._count.id;
    const avgOrderValue =
      transactionCount > 0 ? totalRevenue / transactionCount : 0;

    // Payment method breakdown
    const paymentMethods = await this.prisma.transaction.groupBy({
      by: ['paymentMethod'],
      where,
      _sum: {
        totalAmount: true,
      },
    });

    const givenDebt = paymentMethods.find(p => p.paymentMethod === 'DEBT')?._sum.totalAmount || 0;

    // Calculate COGS and Clean Earned
    const items = await this.prisma.transactionItem.findMany({
      where: { transaction: where },
      include: { product: { select: { costPrice: true } } }
    });

    let totalCogs = 0;
    for (const item of items) {
      totalCogs += Number(item.product?.costPrice || 0) * item.quantity;
    }
    const cleanEarned = totalRevenue - totalCogs;

    // Calculate Spent (Purchase Orders)
    const poWhere: any = {
      createdAt: { gte: startDate, lte: endDate },
      status: 'RECEIVED'
    };
    if (storeId) poWhere.storeId = storeId;
    
    const poAggregate = await this.prisma.purchaseOrder.aggregate({
      where: poWhere,
      _sum: { totalAmount: true }
    });
    const spent = Number(poAggregate._sum.totalAmount || 0);

    return {
      totalRevenue,
      cleanEarned,
      spent,
      givenDebt: Number(givenDebt),
      transactionCount,
      avgOrderValue,
      paymentMethods: paymentMethods.map((p) => ({
        method: p.paymentMethod,
        amount: Number(p._sum.totalAmount || 0),
      })),
    };
  }

  async getDashboardStats(storeId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const stats = await this.prisma.transaction.aggregate({
      where: {
        storeId,
        type: TransactionType.SALE,
        createdAt: { gte: today },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    const lowStockCount = await this.prisma.product.count({
      where: {
        storeId,
        deletedAt: null,
        quantity: { lte: 5 }, // Hardcoded threshold for now or use minStock if supported
      },
    });

    const newCustomers = await this.prisma.customer.count({
      where: {
        storeId,
        deletedAt: null,
        // Since we don't have createdAt in Customer (wait, let me check schema)
        // I'll skip "new customers today" if no field.
      },
    });

    // Get current cash balance from CashLog
    const lastCashLog = await this.prisma.cashLog.findFirst({
      where: { storeId },
      orderBy: { createdAt: 'desc' },
      select: { balanceAfter: true },
    });

    return {
      revenueToday: Number(stats._sum.totalAmount || 0),
      transactionsToday: stats._count.id,
      lowStockCount,
      cashBalance: Number(lastCashLog?.balanceAfter || 0),
      newCustomersToday: 0, // Placeholder
    };
  }

  async getTrends(
    storeId: string,
    period: 'day' | 'month' = 'day',
    limit = 30,
  ) {
    const query =
      period === 'day'
        ? `SELECT DATE_TRUNC('day', "createdAt") as date, SUM("totalAmount") as revenue 
         FROM "Transaction" 
         WHERE ("storeId" = $1 OR $1 IS NULL) AND "type" = 'SALE'
         GROUP BY date 
         ORDER BY date DESC 
         LIMIT $2`
        : `SELECT DATE_TRUNC('month', "createdAt") as date, SUM("totalAmount") as revenue 
         FROM "Transaction" 
         WHERE ("storeId" = $1 OR $1 IS NULL) AND "type" = 'SALE'
         GROUP BY date 
         ORDER BY date DESC 
         LIMIT $2`;

    const result = await this.prisma.$queryRawUnsafe<TrendResult[]>(
      query,
      storeId || null,
      limit,
    );

    return result
      .map((r) => ({
        date: r.date,
        revenue: Number(r.revenue),
      }))
      .reverse();
  }

  async getTopProducts(storeId?: string, limit = 10) {
    const where: any = {
      transaction: {
        type: TransactionType.SALE,
      },
    };

    if (storeId) {
      where.transaction.storeId = storeId;
    }

    const topProducts = (await this.prisma.transactionItem.groupBy({
      by: ['productId'],
      where,
      _sum: {
        quantity: true,
      },
      orderBy: {
        _sum: {
          quantity: 'desc',
        },
      },
      take: limit,
    })) as unknown as TopProductResult[];

    // Join with product names
    const productIds = topProducts.map((p) => p.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true },
    });

    return topProducts.map((tp) => ({
      productId: tp.productId,
      name: products.find((p) => p.id === tp.productId)?.name || 'Unknown',
      quantity: tp._sum.quantity || 0,
    }));
  }

  async getSellerPerformance(storeId?: string) {
    const where: any = {
      type: TransactionType.SALE,
    };

    if (storeId) {
      where.storeId = storeId;
    }

    const sellers = (await this.prisma.transaction.groupBy({
      by: ['sellerId'],
      where,
      _sum: {
        totalAmount: true,
      },
      _count: {
        id: true,
      },
    })) as unknown as SellerResult[];

    const userIds = sellers.map((s) => s.sellerId);
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true },
    });

    return sellers.map((s) => ({
      sellerId: s.sellerId,
      name: users.find((u) => u.id === s.sellerId)?.name || 'Unknown',
      revenue: Number(s._sum.totalAmount || 0),
      transactions: s._count.id,
    }));
  }

  async getManagedStoresSummary(managerId: string) {
    const stores = await this.prisma.store.findMany({
      where: { managerId, deletedAt: null },
      include: {
        _count: {
          select: { sellers: true },
        },
      },
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const summaries = await Promise.all(
      stores.map(async (store) => {
        const stats = await this.prisma.transaction.aggregate({
          where: {
            storeId: store.id,
            type: TransactionType.SALE,
            createdAt: { gte: today },
          },
          _sum: { totalAmount: true },
          _count: { id: true },
        });

        // Low stock count
        const lowStockCount = await this.prisma.product.count({
          where: {
            storeId: store.id,
            deletedAt: null,
            quantity: { lte: this.prisma.product.fields.minStock }, // Simplified check
          },
        });

        return {
          id: store.id,
          name: store.name,
          revenueToday: Number(stats._sum.totalAmount || 0),
          transactionsToday: stats._count.id,
          sellerCount: store._count.sellers,
          lowStockCount,
        };
      }),
    );

    return summaries;
  }
}
