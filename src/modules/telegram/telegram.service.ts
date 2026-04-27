import { Injectable } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class TelegramService {
  constructor(
    @InjectBot() private bot: Telegraf<any>,
    private prisma: PrismaService,
  ) {}

  async sendMessage(chatId: string, message: string) {
    try {
      await this.bot.telegram.sendMessage(chatId, message, {
        parse_mode: 'HTML',
      });
    } catch (e) {
      console.error(`Failed to send telegram message to ${chatId}`, e);
    }
  }

  async notifyStoreManagers(storeId: string, message: string) {
    const managers = await this.prisma.user.findMany({
      where: {
        OR: [
          { managedStores: { some: { id: storeId } } },
          { role: 'SUPERADMIN' },
        ],
        telegramChatId: { not: null },
      },
    });

    for (const manager of managers) {
      if (manager.telegramChatId) {
        await this.sendMessage(manager.telegramChatId, message);
      }
    }
  }

  async notifyUser(userId: string, message: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (user?.telegramChatId) {
      await this.sendMessage(user.telegramChatId, message);
    }
  }
}
