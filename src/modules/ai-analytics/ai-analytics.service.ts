import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import * as ss from 'simple-statistics';
import { TransactionType } from '@prisma/client';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AIAnalyticsService {
  private readonly logger = new Logger(AIAnalyticsService.name);
  private genAI: GoogleGenerativeAI;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    const apiKey = this.configService.get<string>('GOOGLE_AI_API_KEY');
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
    }
  }

  /**
   * Predicts future sales for a product based on historical data.
   */
  async predictSales(storeId: string, productId: string, days: number = 7) {
    const historicalDays = 60; // Look back 60 days
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - historicalDays);

    const items = await this.prisma.transactionItem.findMany({
      where: {
        productId,
        transaction: {
          storeId,
          type: TransactionType.SALE,
          createdAt: { gte: startDate },
        },
      },
      select: {
        quantity: true,
        transaction: {
          select: { createdAt: true },
        },
      },
    });

    if (items.length < 5) {
      return {
        predictedTotal: 0,
        confidence: 0,
        message: 'Insufficient data for prediction',
      };
    }

    // Group by day
    const salesByDay = new Map<string, number>();
    items.forEach((item) => {
      const day = item.transaction.createdAt.toISOString().split('T')[0];
      salesByDay.set(day, (salesByDay.get(day) || 0) + item.quantity);
    });

    // Prepare data for linear regression
    const data: [number, number][] = [];
    for (let i = 0; i <= historicalDays; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      const dayStr = d.toISOString().split('T')[0];
      data.push([i, salesByDay.get(dayStr) || 0]);
    }

    const l = ss.linearRegression(data);
    const line = ss.linearRegressionLine(l);

    // Predict next N days
    let predictedTotal = 0;
    for (let i = historicalDays + 1; i <= historicalDays + days; i++) {
      predictedTotal += Math.max(0, line(i));
    }

    // Calculate confidence (R-squared)
    const r2 =
      ss.sampleCorrelation(
        data.map((d) => d[0]),
        data.map((d) => d[1]),
      ) ** 2;

    return {
      predictedTotal: Math.round(predictedTotal),
      confidence: Math.round(r2 * 100),
      slope: l.m,
    };
  }

  /**
   * Identifies products that are likely to run out of stock soon.
   */
  async getInventoryHealth(storeId: string) {
    const products = await this.prisma.product.findMany({
      where: { storeId, deletedAt: null },
      include: { supplier: { select: { name: true } } },
    });

    const insights: any[] = [];

    for (const product of products) {
      // Predict sales for the next 7 days to get daily velocity
      const prediction = await this.predictSales(storeId, product.id, 7);
      const dailyVelocity = prediction.predictedTotal / 7;

      const isLowStock = product.quantity <= product.minStock;
      
      if (dailyVelocity > 0 || isLowStock) {
        const daysRemaining = dailyVelocity > 0 ? product.quantity / dailyVelocity : (isLowStock ? 0 : 999);

        // Include if below minStock OR runway < 14 days
        if (daysRemaining < 14 || isLowStock) {
          insights.push({
            productId: product.id,
            name: product.name,
            currentStock: product.quantity,
            minStock: product.minStock,
            dailyVelocity: parseFloat(dailyVelocity.toFixed(2)),
            daysRemaining: daysRemaining === 999 ? '∞' : Math.round(daysRemaining),
            supplierName: product.supplier?.name || 'Таъминкунандаи номаълум',
            status: daysRemaining < 3 || isLowStock ? 'CRITICAL' : 'WARNING',
          });
        }
      }
    }

    return insights.sort((a, b) => {
      if (a.daysRemaining === '∞') return 1;
      if (b.daysRemaining === '∞') return -1;
      return (a.daysRemaining as number) - (b.daysRemaining as number);
    });
  }

  /**
   * Generates a list of suggested orders grouped by supplier.
   */
  async getSuggestedOrders(storeId: string) {
    const health = await this.getInventoryHealth(storeId);
    
    // Only suggest items that are CRITICAL or WARNING
    const criticalItems = health.filter(item => item.status === 'CRITICAL' || item.daysRemaining < 7);

    const products = await this.prisma.product.findMany({
      where: { id: { in: criticalItems.map(i => i.productId) } },
      select: {
        id: true,
        name: true,
        costPrice: true,
        supplierId: true,
        quantity: true,
        minStock: true,
      }
    });

    const groupedBySupplier: Record<string, any[]> = {};

    products.forEach(product => {
      const supplierId = product.supplierId || 'unassigned';
      if (!groupedBySupplier[supplierId]) {
        groupedBySupplier[supplierId] = [];
      }
      
      // Calculate suggested quantity (target: 30 days of stock or minStock * 2)
      const itemHealth = criticalItems.find(i => i.productId === product.id);
      const velocity = itemHealth?.dailyVelocity || 0;
      const suggestedQty = Math.max(
        Math.ceil(velocity * 30) - product.quantity, 
        product.minStock * 2
      );

      groupedBySupplier[supplierId].push({
        productId: product.id,
        name: product.name,
        currentStock: product.quantity,
        suggestedQuantity: suggestedQty,
        costPrice: Number(product.costPrice),
      });
    });

    return groupedBySupplier;
  }

  /**
   * Generates a natural language summary of recent performance using Google Gemini AI.
   */
  async getPerformanceSummary(storeId: string) {
    const summary = await this.prisma.transaction.aggregate({
      where: { storeId, type: TransactionType.SALE },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    const revenue = Number(summary._sum.totalAmount || 0);
    const count = summary._count.id;

    // Calculate COGS and Clean Earned
    const items = await this.prisma.transactionItem.findMany({
      where: { transaction: { storeId, type: TransactionType.SALE } },
      include: { product: { select: { costPrice: true } } }
    });

    let totalCogs = 0;
    for (const item of items) {
      totalCogs += Number(item.product?.costPrice || 0) * item.quantity;
    }
    const cleanEarned = revenue - totalCogs;

    // Calculate Spent
    const poAggregate = await this.prisma.purchaseOrder.aggregate({
      where: { storeId, status: 'RECEIVED' },
      _sum: { totalAmount: true }
    });
    const spent = Number(poAggregate._sum.totalAmount || 0);

    // Calculate Given Debt
    const debtAggregate = await this.prisma.transaction.aggregate({
      where: { storeId, type: TransactionType.SALE, paymentMethod: 'DEBT' },
      _sum: { totalAmount: true }
    });
    const givenDebt = Number(debtAggregate._sum.totalAmount || 0);

    if (!this.genAI) {
      return {
        summary:
          'Хулосаи AI дастрас нест (калиди API мавҷуд нест). Фурӯши шумо имрӯз ' +
          count +
          ' адад мебошад.',
        generatedAt: new Date(),
      };
    }

    try {
      const model = this.genAI.getGenerativeModel({
        model: 'gemini-2.0-flash',
      });
      const prompt = `Амнчун як мушовири касбии тиҷоратӣ баромад кунед. 
      Нишондиҳандаҳои молиявии зеринро барои мағоза таҳлил кунед:
      - Даромади умумӣ (Revenue): ${revenue} сомонӣ
      - Миқдори фурӯшҳо: ${count}
      - Фоидаи соф (Clean Earned): ${cleanEarned} сомонӣ
      - Хароҷот барои мол (Spent/Purchases): ${spent} сомонӣ
      - Қарзҳои додашуда (Debt Given): ${givenDebt} сомонӣ
      
      Хулосаи касбӣ ва тавсияҳои муфидро барои менеҷери мағоза дар 2-3 ҷумла бо забони тоҷикӣ пешниҳод кунед. Фақат хулосаро бе истифодаи markdown (бе ситорачаҳо ва ғайра) нависед.`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      return {
        summary: text.trim(),
        generatedAt: new Date(),
      };
    } catch (error) {
      this.logger.error('Gemini AI Error:', error);
      return {
        summary:
          'Фурӯши шумо ' +
          count +
          ' бо даромади умумии ' +
          revenue +
          ' сомонӣ мебошад. Хулосаи AI ноком шуд.',
        generatedAt: new Date(),
      };
    }
  }

  /**
   * AI Chat with context-aware store data.
   */
  async chat(storeId: string, userMessage: string, userRole?: string) {
    if (!this.genAI) {
      return {
        message: 'AI Chat is currently unavailable (API key missing).',
        generatedAt: new Date(),
      };
    }

    try {
      // 1. Gather context data
      const [summary, topProducts, lowStock] = await Promise.all([
        this.prisma.transaction.aggregate({
          where: { storeId, type: TransactionType.SALE },
          _sum: { totalAmount: true },
          _count: { id: true },
        }),
        this.prisma.transactionItem.groupBy({
          by: ['productId'],
          where: {
            transaction: { storeId, type: TransactionType.SALE },
          },
          _sum: { quantity: true },
          orderBy: { _sum: { quantity: 'desc' } },
          take: 5,
        }),
        this.prisma.product.findMany({
          where: { storeId, quantity: { lte: 10 }, deletedAt: null },
          select: { name: true, quantity: true },
          take: 5,
        }),
      ]);

      // 2. Fetch product names for top products
      const productIds = topProducts.map((p) => p.productId);
      const productNames = await this.prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true },
      });

      const topProductsWithNames = topProducts.map((tp) => ({
        name:
          productNames.find((pn) => pn.id === tp.productId)?.name || 'Unknown',
        sold: tp._sum.quantity,
      }));

      // 3. Prepare the context prompt
      const context = `
      Context for Store ${storeId}:
      - Total Sales Revenue: ${Number(summary._sum.totalAmount || 0)} TJS
      - Total Transactions: ${summary._count.id}
      - Top Products: ${topProductsWithNames.map((p) => `${p.name} (${p.sold} units)`).join(', ')}
      - Low Stock Items: ${lowStock.map((p) => `${p.name} (${p.quantity} left)`).join(', ')}
      `;

      // Fallback logic for models based on the available list for this API Key
      const modelNames = [
        'gemini-2.0-flash',
        'gemini-flash-latest',
        'gemini-pro-latest',
      ];
      let lastError = null;

      for (const modelName of modelNames) {
        try {
          // Some environments require 'models/' prefix, some don't.
          // The SDK usually handles it, but let's be safe.
          const personality =
            userRole === 'SUPERADMIN'
              ? 'You are AvorX AI, the Senior Strategic Assistant for the SuperAdmin of the industrial enterprise. You have full visibility and provide high-level business consultation.'
              : 'You are AvorX AI, a professional business assistant for industrial retail store management.';

          const model = this.genAI.getGenerativeModel({ model: modelName });
          const chat = model.startChat({
            history: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${personality} I will provide you with store data, and you will answer my questions based on it. Answer in the same language as the question (Tajik or Russian preferred). ${context}`,
                  },
                ],
              },
              {
                role: 'model',
                parts: [
                  {
                    text:
                      userRole === 'SUPERADMIN'
                        ? 'Приветствую, Админ. Я готов к стратегическому анализу предприятия AvorX. Какие показатели мы изучим?'
                        : 'Понял. Я готов анализировать данные магазина AvorX и отвечать на ваши вопросы. Чем я могу помочь?',
                  },
                ],
              },
            ],
          });

          const result = await chat.sendMessage(userMessage);
          const response = await result.response;

          return {
            message: response.text().trim(),
            generatedAt: new Date(),
          };
        } catch (err) {
          this.logger.warn(`Model ${modelName} failed: ${err.message}`);
          lastError = err;
          continue;
        }
      }

      throw lastError || new Error('Ҳамаи моделҳои AI ноком шуданд.');
    } catch (error) {
      this.logger.error('Gemini Chat Error:', error);
      return {
        message:
          'Хатогӣ: ' +
          (error.message ||
            'Дар вақти коркарди саволи шумо бо AI хатогӣ рӯй дод.'),
        generatedAt: new Date(),
      };
    }
  }

  /**
   * Gets system-wide overview for SuperAdmin.
   */
  async getSystemOverview() {
    const [totalUsers, totalTransactions, stores, topUsers] = await Promise.all(
      [
        this.prisma.user.count({ where: { deletedAt: null } }),
        this.prisma.transaction.aggregate({
          where: { type: TransactionType.SALE },
          _sum: { totalAmount: true },
          _count: { id: true },
        }),
        this.prisma.store.findMany({
          include: {
            _count: { select: { transactions: true, products: true } },
          },
          take: 10,
        }),
        this.prisma.user.findMany({
          where: { deletedAt: null },
          select: {
            id: true,
            name: true,
            role: true,
            storeId: true,
            _count: { select: { transactions: true } },
          },
          orderBy: { transactions: { _count: 'desc' } },
          take: 5,
        }),
      ],
    );

    const storeStats = await Promise.all(
      stores.map(async (store) => {
        const revenue = await this.prisma.transaction.aggregate({
          where: { storeId: store.id, type: TransactionType.SALE },
          _sum: { totalAmount: true },
          _count: { id: true },
        });
        return {
          id: store.id,
          name: store.name,
          transactions: revenue._count.id,
          revenue: Number(revenue._sum.totalAmount || 0),
          products: store._count.products,
        };
      }),
    );

    storeStats.sort((a, b) => b.revenue - a.revenue);

    return {
      totalUsers,
      totalRevenue: Number(totalTransactions._sum.totalAmount || 0),
      totalTransactions: totalTransactions._count.id,
      topStores: storeStats.slice(0, 5),
      topUsers: topUsers.map((u) => ({
        name: u.name,
        role: u.role,
        transactions: u._count.transactions,
      })),
    };
  }

  /**
   * AI Chat for SuperAdmin with full system-wide context.
   */
  async superAdminChat(userMessage: string) {
    if (!this.genAI) {
      return {
        message: 'AI Chat is currently unavailable (API key missing).',
        generatedAt: new Date(),
      };
    }

    try {
      const overview = await this.getSystemOverview();

      const context = `
      AvorX CRM System Overview:
      - Total Users: ${overview.totalUsers}
      - Total System Revenue: ${overview.totalRevenue} TJS
      - Total Transactions: ${overview.totalTransactions}
      - Top Stores by Revenue: ${overview.topStores.map((s) => `${s.name} (${s.revenue} TJS, ${s.transactions} sales)`).join('; ')}
      - Most Active Users: ${overview.topUsers.map((u) => `${u.name} [${u.role}] (${u.transactions} transactions)`).join(', ')}
      `;

      const modelNames = [
        'gemini-2.0-flash',
        'gemini-flash-latest',
        'gemini-pro-latest',
      ];
      let lastError: any = null;

      for (const modelName of modelNames) {
        try {
          const model = this.genAI.getGenerativeModel({ model: modelName });
          const chat = model.startChat({
            history: [
              {
                role: 'user',
                parts: [
                  {
                    text: `You are AvorX Enterprise AI, the Senior Strategic Assistant for the SuperAdmin of the AvorX CRM platform. You have full visibility into all stores and managers. Answer questions about system performance, manager activity, top accounts, and business intelligence. Answer in Tajik or Russian as preferred. Here is the current system data: ${context}`,
                  },
                ],
              },
              {
                role: 'model',
                parts: [
                  {
                    text: 'Приветствую, Главный Администратор. Я готов предоставить полный стратегический анализ по всем магазинам и менеджерам системы AvorX. Какие показатели вас интересуют?',
                  },
                ],
              },
            ],
          });

          const result = await chat.sendMessage(userMessage);
          const response = result.response;
          const text = response.text();

          if (!text) {
            throw new Error('AI баргардонидани ҷавоби холӣ.');
          }

          return {
            message: text.trim(),
            generatedAt: new Date(),
          };
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : String(err);
          this.logger.warn(
            `SuperAdmin model ${modelName} failed: ${errorMessage}`,
          );
          lastError = err;
          continue;
        }
      }

      throw (
        lastError ||
        new Error(
          'Ҳамаи моделҳои AI ноком шуданд. Лутфан калиди API-ро санҷед.',
        )
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Хатои номаълум';
      this.logger.error('SuperAdmin Chat Error:', errorMessage);

      // Check if it's a safety block
      if (errorMessage.includes('SAFETY') || errorMessage.includes('blocked')) {
        return {
          message:
            'Бубахшед, ин савол аз ҷониби филтрҳои бехатарии AI маҳкам карда шуд. Лутфан саволи дигар диҳед.',
          generatedAt: new Date(),
        };
      }

      return {
        message:
          'Хатогӣ дар вақти коркард: ' +
          (errorMessage || 'Лутфан дубора кӯшиш кунед.'),
        generatedAt: new Date(),
      };
    }
  }

  /**
   * Generates a professional product description using AI.
   */
  async generateProductDescription(name: string) {
    if (!this.genAI) {
      return { description: '' };
    }

    try {
      const model = this.genAI.getGenerativeModel({
        model: 'gemini-2.0-flash',
      });
      const prompt = `Маҳсулот: "${name}". 
      Барои ин маҳсулот тавсифи кӯтоҳ ва касбӣ ба забони тоҷикӣ нависед (ҳадди аксар 2-3 ҷумла). 
      Тавсиф бояд барои мағозаи саноатӣ мувофиқ бошад. 
      Танҳо матни тавсифро баргардонед, бе ягон нишони иловагӣ.`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      return { description: response.text().trim() };
    } catch (error) {
      this.logger.error('AI Description Error:', error);
      return { description: '' };
    }
  }
}
