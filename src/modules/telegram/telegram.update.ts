import { Update, Start, Help, On, Ctx, Command } from 'nestjs-telegraf';
import { Context } from 'telegraf';
import { TelegramService } from './telegram.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { ProductsService } from '../products/products.service';

@Update()
export class TelegramUpdate {
  constructor(
    private readonly telegramService: TelegramService,
    private readonly prisma: PrismaService,
    private readonly analyticsService: AnalyticsService,
    private readonly productsService: ProductsService,
  ) {}

  @Start()
  async onStart(@Ctx() ctx: Context) {
    console.log('Telegram Bot: Received /start command');
    await ctx.reply('Салом! Бот кор карда истодааст. /help -ро пахш кунед.');
  }

  @Help()
  async onHelp(@Ctx() ctx: Context) {
    console.log('Telegram Bot: Received /help command');
    await ctx.reply(
      '📜 Рӯйхати фармонҳо:\n' +
        '/start - Оғози кор ва пайвастшавӣ\n' +
        '/status - Ҳолати умумии мағоза (имрӯз)\n' +
        '/stock - Маҳсулоти каммонда\n' +
        '/help - Кӯмак',
    );
  }

  @Command('status')
  async onStatus(@Ctx() ctx: Context) {
    const user = await this.prisma.user.findUnique({
      where: { telegramChatId: ctx.chat?.id.toString() },
      include: { managedStores: true },
    });

    if (!user || (user.role !== 'SUPERADMIN' && user.role !== 'MANAGER')) {
      await ctx.reply('⛔️ Шумо ба ин фармон дастрасӣ надоред.');
      return;
    }

    const storeId = user.role === 'SUPERADMIN' ? undefined : user.storeId;
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const summary = await this.analyticsService.getSummary(
      storeId || undefined,
      startOfDay,
    );

    let message = `📊 <b>Ҳисоботи имрӯза:</b>\n\n`;
    message += `💰 Даромад: <b>${summary.totalRevenue} TJS</b>\n`;
    message += `📝 Теъдоди фурӯш: <b>${summary.transactionCount}</b>\n`;
    message += `🛒 Миёнаи чек: <b>${summary.avgOrderValue.toFixed(2)} TJS</b>\n\n`;

    if (summary.paymentMethods.length > 0) {
      message += `<b>Намуди пардохт:</b>\n`;
      summary.paymentMethods.forEach((p) => {
        message += `- ${p.method}: ${p.amount} TJS\n`;
      });
    }

    await ctx.reply(message, { parse_mode: 'HTML' });
  }

  @Command('stock')
  async onStock(@Ctx() ctx: Context) {
    const user = await this.prisma.user.findUnique({
      where: { telegramChatId: ctx.chat?.id.toString() },
    });

    if (!user || (user.role !== 'SUPERADMIN' && user.role !== 'MANAGER')) {
      await ctx.reply('⛔️ Шумо ба ин фармон дастрасӣ надоред.');
      return;
    }

    if (!user.storeId && user.role !== 'SUPERADMIN') {
      await ctx.reply('⚠️ Мағоза вобаста нашудааст.');
      return;
    }

    const products = await this.prisma.product.findMany({
      where: {
        storeId: user.storeId || undefined,
        deletedAt: null,
        quantity: { lte: this.prisma.product.fields.minStock },
      },
      orderBy: { quantity: 'asc' },
      take: 20,
    });

    if (products.length === 0) {
      await ctx.reply('✅ Ҳамаи маҳсулот дар анбор кифоя аст.');
      return;
    }

    let message = `⚠️ <b>Маҳсулоти каммонда:</b>\n\n`;
    products.forEach((p, i) => {
      message += `${i + 1}. ${p.name} — <b>${p.quantity} дона</b> (ҳадди ақал: ${p.minStock})\n`;
    });

    await ctx.reply(message, { parse_mode: 'HTML' });
  }

  @On('text')
  async onMessage(@Ctx() ctx: Context) {
    console.log('Telegram Bot: Received message:', (ctx as any).message?.text);
    // Basic echo or ignore
  }
}
