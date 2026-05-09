import { Update, Start, Help, On, Ctx } from 'nestjs-telegraf';
import { Context } from 'telegraf';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { AIAnalyticsService } from '../ai-analytics/ai-analytics.service';
import axios from 'axios';

@Update()
export class TelegramUpdate {
  private readonly logger = new Logger(TelegramUpdate.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AIAnalyticsService,
  ) {}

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
    const text = (ctx.message as any).text;
    if (text.startsWith('/')) return; // Ignore other commands

    const user = await this.prisma.user.findFirst({
      where: { telegramChatId: ctx.chat!.id.toString() },
    });

    if (!user) {
      await ctx.reply('⚠️ Лутфан аввал ҳисоби худро пайваст кунед бо истифода аз /start.');
      return;
    }

    await ctx.sendChatAction('typing');
    
    // For Managers, use global chat
    if (user.role === 'MANAGER' || user.role === 'SUPERADMIN') {
      const response = await this.aiService.globalManagerChat(user.id, text);
      await ctx.reply(response.message, { parse_mode: 'HTML' });
    } else {
      // For Sellers, use store-specific chat if assigned
      if (user.storeId) {
        const response = await this.aiService.chat(user.storeId, text, user.role);
        await ctx.reply(response.message, { parse_mode: 'HTML' });
      } else {
        await ctx.reply('Маълумот дастрас нест.');
      }
    }
  }

  @On('voice')
  async onVoice(@Ctx() ctx: Context) {
    const voice = (ctx.message as any).voice;
    
    const user = await this.prisma.user.findFirst({
      where: { telegramChatId: ctx.chat!.id.toString() },
    });

    if (!user) {
      await ctx.reply('⚠️ Лутфан аввал ҳисоби худро пайваст кунед.');
      return;
    }

    try {
      await ctx.sendChatAction('typing');
      
      const fileId = voice.file_id;
      const link = await ctx.telegram.getFileLink(fileId);
      
      // Download the file
      const response = await axios.get(link.toString(), { responseType: 'arraybuffer' });
      const buffer = Buffer.from(response.data);

      const prompt = `You are the AvorX Business Assistant. The user sent a voice message. 
      Transcribe it and fulfill the request based on their data. 
      Answer in Tajik or Russian. User Role: ${user.role}. User Name: ${user.name}.`;

      const aiResponse = await (this.aiService as any).multiAI.generateFromAudio(
        buffer, 
        'audio/ogg', 
        prompt
      );

      await ctx.reply(`🎙️ <b>Таҳлили овозӣ:</b>\n\n${aiResponse}`, { parse_mode: 'HTML' });
    } catch (error) {
      this.logger.error(`Voice processing error: ${error.message}`);
      await ctx.reply('❌ Бубахшед, дар вақти коркарди паёми овозии шумо хатогӣ рӯй дод.');
    }
  }
}
