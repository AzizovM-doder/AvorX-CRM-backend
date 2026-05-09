import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import * as ss from 'simple-statistics';
import { TransactionType } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { MultiModelAIService, AIProvider } from './multi-model-ai.service';

@Injectable()
export class AIAnalyticsService {
  private readonly logger = new Logger(AIAnalyticsService.name);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private multiAI: MultiModelAIService,
  ) {}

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
      // NO LIMIT: We can fetch many more products now
      take: 100, 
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

    try {
      const prompt = `Амнчун як мушовири касбии тиҷоратӣ баромад кунед. 
      Нишондиҳандаҳои молиявии зеринро барои мағоза таҳлил кунед:
      - Даромади умумӣ (Revenue): ${revenue} сомонӣ
      - Миқдори фурӯшҳо: ${count}
      - Фоидаи соф (Clean Earned): ${cleanEarned} сомонӣ
      - Хароҷот барои мол (Spent/Purchases): ${spent} сомонӣ
      - Қарзҳои додашуда (Debt Given): ${givenDebt} сомонӣ
      
      Хулосаи касбӣ ва тавсияҳои муфидро барои менеҷери мағоза дар 2-3 ҷумла бо забони тоҷикӣ пешниҳод кунед. Фақат хулосаро бе истифодаи markdown (бе ситорачаҳо ва ғайра) нависед.`;

      const text = await this.multiAI.generateContent(prompt, { 
        provider: AIProvider.GOOGLE, 
        model: 'gemini-1.5-pro' 
      });

      return {
        summary: text,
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

      // 3. Prepare the context prompt (expanded data)
      const context = `
      Context for Store ${storeId}:
      - Total Sales Revenue: ${Number(summary._sum.totalAmount || 0)} TJS
      - Total Transactions: ${summary._count.id}
      - Top Products: ${topProductsWithNames.map((p) => `${p.name} (${p.sold} units)`).join(', ')}
      - Low Stock Items: ${lowStock.map((p) => `${p.name} (${p.quantity} left)`).join(', ')}
      - Detailed Inventory Summary: ${productNames.map(p => p.name).join(', ')}
      `;

      const personality =
        userRole === 'SUPERADMIN'
          ? 'You are AvorX AI, the Senior Strategic Assistant for the SuperAdmin of the industrial enterprise. You have full visibility and provide high-level business consultation.'
          : 'You are AvorX AI, a professional business assistant for industrial retail store management.';

      const message = await this.multiAI.chat([
        { role: 'system', content: `${personality} Answer in the same language as the question (Tajik or Russian preferred). ${context}` },
        { role: 'user', content: userMessage }
      ], { model: 'anthropic/claude-3.5-sonnet' });

      return {
        message,
        generatedAt: new Date(),
      };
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

      const response = await this.multiAI.chat([
        { 
          role: 'system', 
          content: `You are AvorX Enterprise AI, the Senior Strategic Assistant for the SuperAdmin of the AvorX CRM platform. You have full visibility into all stores and managers. Answer questions about system performance, manager activity, top accounts, and business intelligence. Answer in Tajik or Russian as preferred. Here is the current system data: ${context}` 
        },
        { role: 'user', content: userMessage }
      ], { model: 'meta-llama/llama-3.1-405b-instruct' });

      return {
        message: response,
        generatedAt: new Date(),
      };
    } catch (error) {
      this.logger.error('SuperAdmin Chat Error:', error);
      return {
        message: 'Хатогӣ дар вақти коркарди саволи шумо: ' + (error.message || 'Лутфан дубора кӯшиш кунед.'),
        generatedAt: new Date(),
      };
    }
  }

  /**
   * Generates a professional product description using AI.
   */
  async generateProductDescription(name: string) {
    try {
      const prompt = `Маҳсулот: "${name}". 
      Барои ин маҳсулот тавсифи кӯтоҳ ва касбӣ ба забони тоҷикӣ нависед (ҳадди аксар 2-3 ҷумла). 
      Тавсиф бояд барои мағозаи саноатӣ мувофиқ бошад. 
      Танҳо матни тавсифро баргардонед, бе ягон нишони иловагӣ.`;

      const description = await this.multiAI.generateContent(prompt, { model: 'gemini-1.5-flash' });
      return { description };
    } catch (error) {
      this.logger.error('AI Description Error:', error);
      return { description: '' };
    }
  }

  /**
   * AI Semantic Search: Finds products based on natural language intent.
   */
  async semanticSearch(storeId: string, query: string) {
    const products = await this.prisma.product.findMany({
      where: { storeId, deletedAt: null },
      select: { id: true, name: true, description: true, costPrice: true, maxPrice: true, quantity: true },
    });

    const context = `
    Products in Inventory:
    ${products.map(p => `ID: ${p.id}, Name: ${p.name}, Desc: ${p.description || 'N/A'}, Price: ${p.maxPrice} TJS, Qty: ${p.quantity}`).join('\n')}
    `;

    const prompt = `
    Given the user's search query: "${query}"
    And the current inventory:
    ${context}

    Find the most relevant products that match the user's intent. 
    Return the result as a JSON array of product IDs ONLY. Example: ["id1", "id2"].
    If nothing matches, return []. 
    Do not include any explanation or markdown tags.
    `;

    const result = await this.multiAI.generateContent(prompt, { model: 'gemini-1.5-flash' });
    
    try {
      const ids = JSON.parse(result.replace(/```json|```/g, '').trim());
      return this.prisma.product.findMany({
        where: { id: { in: ids } },
        include: { store: { select: { name: true } } }
      });
    } catch (e) {
      this.logger.error('Failed to parse semantic search result:', result);
      return [];
    }
  }

  /**
   * AI Chat for Managers with multi-store context.
   */
  async globalManagerChat(managerId: string, message: string) {
    const stores = await this.prisma.store.findMany({
      where: { managerId, deletedAt: null },
      include: {
        _count: { select: { transactions: true, products: true } }
      }
    });

    const storeStats = await Promise.all(stores.map(async store => {
      const revenue = await this.prisma.transaction.aggregate({
        where: { storeId: store.id, type: TransactionType.SALE },
        _sum: { totalAmount: true }
      });
      return {
        name: store.name,
        revenue: Number(revenue._sum.totalAmount || 0),
        products: store._count.products,
        sales: store._count.transactions
      };
    }));

    const context = `
    You are the Senior Business Consultant for a Manager who owns multiple stores:
    ${storeStats.map(s => `- Store "${s.name}": ${s.revenue} TJS revenue, ${s.sales} sales, ${s.products} products`).join('\n')}
    `;

    const aiResponse = await this.multiAI.chat([
      { role: 'system', content: `You have access to all stores owned by the manager. ${context} Answer in Tajik or Russian.` },
      { role: 'user', content: message }
    ], { model: 'meta-llama/llama-3.1-405b-instruct' });

    return { message: aiResponse, generatedAt: new Date() };
  }

  /**
   * Streaming chat version for UI
   */
  async *streamChat(storeId: string, userMessage: string, userRole?: string, model?: string) {
    const personality =
      userRole === 'SUPERADMIN'
        ? 'You are AvorX AI, the Senior Strategic Assistant for the SuperAdmin of the industrial enterprise.'
        : 'You are AvorX AI, a professional business assistant for industrial retail store management.';

    // Gather minimal context for streaming speed
    const [summary, lowStock] = await Promise.all([
      this.prisma.transaction.aggregate({
        where: { storeId, type: TransactionType.SALE },
        _sum: { totalAmount: true },
      }),
      this.prisma.product.findMany({
        where: { storeId, quantity: { lte: 10 }, deletedAt: null },
        select: { name: true, quantity: true },
        take: 3,
      }),
    ]);

    const context = `Revenue: ${Number(summary._sum.totalAmount || 0)} TJS. Low stock: ${lowStock.map(p => p.name).join(', ')}.`;

    const stream = this.multiAI.streamChat([
      { role: 'system', content: `${personality} Context: ${context}` },
      { role: 'user', content: userMessage }
    ], { model: model || 'meta-llama/llama-3.1-405b-instruct' });

    for await (const chunk of stream) {
      yield chunk;
    }
  }
}
