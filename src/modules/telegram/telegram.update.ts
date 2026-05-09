import { Update, Start, Help, On, Ctx } from 'nestjs-telegraf';
import { Context } from 'telegraf';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Logger } from '@nestjs/common';

@Update()
export class TelegramUpdate {
  private readonly logger = new Logger(TelegramUpdate.name);

  constructor(private readonly prisma: PrismaService) {}

  @Start()
  async onStart(@Ctx() ctx: Context) {
    const message = (ctx.message as any).text;
    const token = message.split(' ')[1];

    if (!token) {
      await ctx.reply(
        '👋 <b>Хуш омадед ба AvorX CRM Bot!</b>\n\n' +
        'Барои пайваст кардани ҳисоби худ, лутфан аз панели идоракунии CRM тугмаи "Link Telegram"-ро пахш кунед.',
        { parse_mode: 'HTML' }
      );
      return;
    }

    try {
      const user = await this.prisma.user.findUnique({
        where: { telegramToken: token },
      });

      if (!user) {
        await ctx.reply('❌ <b>Токени нодуруст ё мӯҳлаташ гузашта.</b> Лутфан бори дигар кӯшиш кунед.', { parse_mode: 'HTML' });
        return;
      }

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          telegramChatId: ctx.chat!.id.toString(),
          telegramToken: null, // Clear token after use
        },
      });

      await ctx.reply(
        `✅ <b>Муваффақият!</b>\n\n` +
        `Ҳисоби шумо (<b>${user.name}</b>) бомуваффақият пайваст шуд.\n` +
        `Акнун шумо огоҳиномаҳои фурӯш ва гузоришҳои ҳаррӯзаро дар ин ҷо мегиред.`,
        { parse_mode: 'HTML' }
      );
    } catch (error) {
      this.logger.error(`Error in telegram start: ${error.message}`);
      await ctx.reply('❌ Хатогӣ ҳангоми пайвастшавӣ. Лутфан дертар кӯшиш кунед.');
    }
  }

  @Help()
  async onHelp(@Ctx() ctx: Context) {
    await ctx.reply(
      '<b>Фармонҳои дастрас:</b>\n' +
      '/start - Оғози кор ва пайвастшавӣ\n' +
      '/help - Кӯмак ва рӯйхати фармонҳо',
      { parse_mode: 'HTML' }
    );
  }

  @On('text')
  async onMessage(@Ctx() ctx: Context) {
    // Basic echo or ignore for now
  }
}
