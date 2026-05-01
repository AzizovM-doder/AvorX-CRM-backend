import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TelegramService } from './telegram.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TelegramJobsService {
  private readonly logger = new Logger(TelegramJobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegramService: TelegramService,
  ) {}

  /**
   * Sends daily business summaries to store managers at 22:00 (10 PM)
   */
  @Cron('0 22 * * *') // Every day at 22:00
  async sendDailySummaries() {
    this.logger.log('Starting daily Telegram summaries...');

    const stores = await this.prisma.store.findMany({
      where: { deletedAt: null },
    });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    for (const store of stores) {
      try {
        // Calculate daily stats
        const transactions = await this.prisma.transaction.findMany({
          where: {
            storeId: store.id,
            createdAt: {
              gte: todayStart,
              lte: todayEnd,
            },
          },
        });

        const totalSales = transactions
          .filter((t) => t.type === 'SALE')
          .reduce((sum, t) => sum.add(t.totalAmount), new Prisma.Decimal(0));

        const totalReturns = transactions
          .filter((t) => t.type === 'RETURN')
          .reduce((sum, t) => sum.add(t.totalAmount), new Prisma.Decimal(0));

        const lastCashLog = await this.prisma.cashLog.findFirst({
          where: { storeId: store.id },
          orderBy: { createdAt: 'desc' },
        });

        const currentBalance = lastCashLog?.balanceAfter || new Prisma.Decimal(0);

        const message = 
          `📊 <b>Ҷамъбасти рӯз: ${store.name}</b>\n` +
          `📅 Сана: ${new Date().toLocaleDateString()}\n\n` +
          `💰 Фурӯш: <b>${totalSales.toFixed(2)} TJS</b>\n` +
          `🔄 Бозгашт: <b>${totalReturns.toFixed(2)} TJS</b>\n` +
          `💵 Дар касса: <b>${currentBalance.toFixed(2)} TJS</b>\n\n` +
          `📈 Шумораи савдо: <b>${transactions.length}</b>\n\n` +
          `<i>Ин гузориши худкор аз AvorX CRM мебошад.</i>`;

        await this.telegramService.notifyStoreManagers(store.id, message);
      } catch (error) {
        this.logger.error(`Failed to send summary for store ${store.id}: ${error.message}`);
      }
    }
  }
}
