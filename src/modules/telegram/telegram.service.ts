import { Injectable, Logger } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);

  constructor(
    @InjectBot() private readonly bot: Telegraf<any>,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Sends a message to a specific chatId
   */
  async sendMessage(chatId: string, message: string) {
    try {
      await this.bot.telegram.sendMessage(chatId, message, {
        parse_mode: 'HTML',
      });
      return true;
    } catch (error) {
      this.logger.error(`Failed to send message to ${chatId}: ${error.message}`);
      return false;
    }
  }

  /**
   * Notifies all linked users of a specific store
   */
  async notifyStoreManagers(storeId: string, message: string) {
    const users = await this.prisma.user.findMany({
      where: {
        storeId,
        telegramChatId: { not: null },
      },
      select: { telegramChatId: true },
    });

    const results = await Promise.all(
      users.map((u) => this.sendMessage(u.telegramChatId!, message)),
    );

    return results.filter(Boolean).length;
  }

  /**
   * Generates a unique linking token for a user
   */
  async generateLinkingToken(userId: string) {
    const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    await this.prisma.user.update({
      where: { id: userId },
      data: { telegramToken: token },
    });
    return token;
  }
}
