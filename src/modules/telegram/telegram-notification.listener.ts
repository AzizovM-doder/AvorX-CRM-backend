import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SystemEvents } from '../../common/events/system-events.enum';
import { TelegramService } from './telegram.service';

@Injectable()
export class TelegramNotificationListener {
  private readonly logger = new Logger(TelegramNotificationListener.name);

  constructor(private readonly telegramService: TelegramService) {}

  @OnEvent(SystemEvents.PRODUCT_LOW_STOCK)
  async handleLowStockEvent(payload: { storeId: string; productName: string; quantity: number; minStock: number }) {
    this.logger.log(`Handling low stock event for ${payload.productName}`);
    const message = 
      `⚠️ <b>ОГОҲӢ: Камшавии мол!</b>\n\n` +
      `Маҳсулоти <b>${payload.productName}</b> аз ҳадди ақал камтар шуд.\n\n` +
      `📦 Боқимонда: <b>${payload.quantity}</b>\n` +
      `📉 Ҳадди ақал (Min): <b>${payload.minStock}</b>\n\n` +
      `<i>Лутфан анборро пур кунед, то фурӯш боздошта нашавад.</i>`;
    
    await this.telegramService.notifyStoreManagers(payload.storeId, message);
  }

  @OnEvent(SystemEvents.DEFECTIVE_PRODUCT_REPORTED)
  async handleDefectiveProductReported(payload: { storeId: string; productName: string; quantity: number; reason: string; reporterName: string }) {
    this.logger.log(`Handling defective product reported event for ${payload.productName}`);
    const message = 
      `❌ <b>ОГОҲӢ: Маҳсулоти корношоям!</b>\n\n` +
      `Маҳсулот: <b>${payload.productName}</b>\n` +
      `Миқдор: <b>${payload.quantity}</b>\n` +
      `Сабаб: <i>${payload.reason}</i>\n` +
      `Корманд: ${payload.reporterName}\n\n` +
      `<i>Ин маҳсулот аз анбор хориҷ карда шуд.</i>`;
    
    await this.telegramService.notifyStoreManagers(payload.storeId, message);
  }

  @OnEvent(SystemEvents.TRANSACTION_CREATED)
  async handleTransactionCreated(payload: { 
    storeId: string; 
    storeName: string; 
    type: string;
    totalAmount: string; 
    paymentMethod: string; 
    sellerId: string;
    sellerName: string;
    customer?: { name: string; remainingDebt: string } | null;
  }) {
    this.logger.log(`Handling transaction created event for store ${payload.storeId}`);

    let title = '💰 <b>Фурӯши нав!</b>';
    let paymentLabel = payload.paymentMethod;

    const isDebt = payload.type === 'SALE' && payload.paymentMethod === 'DEBT';
    const isDebtPayment = payload.type === 'DEBT_PAYMENT';

    if (isDebtPayment) {
      title = '💵 <b>Қарз пардохт шуд!</b>';
    } else if (payload.type === 'RETURN') {
      title = '🔄 <b>Бозгашти мол!</b>';
    } else if (isDebt) {
      title = '🤝 <b>Қарз дода шуд!</b>';
      paymentLabel = 'ҚАРЗ';
    }

    let customerDetails = '';
    if (payload.customer) {
      customerDetails = 
        `👤 <b>Қарздор:</b> ${payload.customer.name}\n` +
        `📉 <b>Қарзи боқимонда:</b> <b>${payload.customer.remainingDebt} TJS</b>\n`;
    }

    const message =
      `${title}\n\n` +
      `🏢 Мағоза: <b>${payload.storeName}</b>\n` +
      `💵 Маблағ: <b>${payload.totalAmount} TJS</b>\n` +
      `💳 Намуд: <b>${paymentLabel}</b>\n` +
      customerDetails +
      `👤 Фурӯшанда: <b>${payload.sellerName}</b>\n` +
      `📅 Сана: ${new Date().toLocaleString('tj-TJ')}`;

    await this.telegramService.notifyStoreManagers(payload.storeId, message);
  }

  @OnEvent(SystemEvents.SUBSCRIPTION_REQUEST_CREATED)
  async handleSubscriptionRequest(payload: { storeName: string; tier: string; userName: string }) {
    this.logger.log(`Handling subscription request event`);
    // Notify all SuperAdmins (we can find them in the service or here)
    const message = 
      `💎 <b>Дархости нави обуна!</b>\n\n` +
      `Мағоза: <b>${payload.storeName}</b>\n` +
      `Тариф: <b>${payload.tier}</b>\n` +
      `Корбар: ${payload.userName}\n\n` +
      `<i>Лутфан дар панели SuperAdmin тасдиқ кунед.</i>`;
    
    // For now, notify the "System" or specific chat if configured
    // In a real app, we'd find all users with Role.SUPERADMIN and telegramChatId
    await this.telegramService.sendMessage(process.env.TELEGRAM_ADMIN_CHAT_ID || '', message);
  }

  @OnEvent(SystemEvents.AUDIT_SENSITIVE_ACTION)
  async handleSensitiveAction(payload: { storeId: string; action: string; userName: string; details: string }) {
    this.logger.log(`Handling sensitive audit action: ${payload.action}`);
    const message = 
      `🛡️ <b>Огоҳии Амниятӣ!</b>\n\n` +
      `Амал: <b>${payload.action}</b>\n` +
      `Иҷрокунанда: <b>${payload.userName}</b>\n` +
      `Тафсилот: ${payload.details}\n\n` +
      `Вақт: ${new Date().toLocaleString()}`;
    
    await this.telegramService.notifyStoreManagers(payload.storeId, message);
  }

  @OnEvent(SystemEvents.SUBSCRIPTION_STATUS_CHANGED)
  async handleSubscriptionStatusChanged(payload: { userId: string; status: 'APPROVED' | 'REJECTED'; tier?: string; reason?: string }) {
    this.logger.log(`Handling subscription status changed for user ${payload.userId}`);
    
    // Find the user's telegramChatId
    const user = await (this.telegramService as any).prisma.user.findUnique({
      where: { id: payload.userId },
      select: { telegramChatId: true, name: true },
    });

    if (!user?.telegramChatId) return;

    let message = '';
    if (payload.status === 'APPROVED') {
      message = 
        `✅ <b>Обунаи шумо тасдиқ шуд!</b>\n\n` +
        `Муҳтарам <b>${user.name}</b>, дархости шумо барои гузаштан ба тарифи <b>${payload.tier}</b> қабул гардид.\n\n` +
        `🚀 Акнун шумо ба ҳамаи имтиёзҳои ин тариф дастрасӣ доред. Ташаккур барои истифодаи AvorX!`;
    } else {
      message = 
        `❌ <b>Обуна рад карда шуд.</b>\n\n` +
        `Дархости шумо барои гузаштан ба тарифи нав рад карда шуд.\n` +
        (payload.reason ? `Сабаб: <i>${payload.reason}</i>\n\n` : '\n') +
        `Лутфан барои маълумоти бештар бо дастгирии техникӣ тамос гиред.`;
    }

    await this.telegramService.sendMessage(user.telegramChatId, message);
  }
}
