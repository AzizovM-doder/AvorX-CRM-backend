import {
  Injectable,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma, TransactionType } from '@prisma/client';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { PromoService } from '../promo/promo.service';

import { TelegramService } from '../telegram/telegram.service';

@Injectable()
export class TransactionsService {
  constructor(
    private prisma: PrismaService,
    private promoService: PromoService,
    private telegramService: TelegramService,
  ) {}

  async create(data: CreateTransactionDto) {
    // 1. Проверка idempotencyKey (Idempotency)
    const existing = await this.prisma.transaction.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
    });
    if (existing) return existing;

    const result = await this.prisma.$transaction(async (tx) => {
      let totalAmount = new Prisma.Decimal(0);
      const transactionItems: any[] = [];
      const lowStockAlerts: string[] = [];

      // 2. Проверка остатков и расчет суммы
      for (const item of data.items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
        });

        if (!product || product.quantity < item.quantity) {
          throw new BadRequestException(
            `Маҳсулоти ${product?.name || item.productId} дар анбор кифоя нест`,
          );
        }

        const newQuantity = product.quantity - item.quantity;

        // Обновление остатков
        await tx.product.update({
          where: { id: item.productId },
          data: { quantity: newQuantity },
        });

        // Check for low stock
        if (newQuantity <= product.minStock) {
          if (newQuantity === 0) {
            lowStockAlerts.push(
              `🚨 <b>ТАМАМ ШУД:</b> ${product.name} (0 мондааст)`,
            );
          } else {
            lowStockAlerts.push(
              `⚠️ <b>КАМ МОНД:</b> ${product.name} (Танҳо ${newQuantity} мондааст, ҳадди ақал: ${product.minStock})`,
            );
          }
        }

        totalAmount = totalAmount.add(product.maxPrice.mul(item.quantity));
        transactionItems.push({
          productId: product.id,
          quantity: item.quantity,
          priceAtSale: product.maxPrice,
        });
      }

      // 2.5 Применение промокода
      let promoCodeId: string | undefined;
      if (data.promoCode) {
        const promo = await this.promoService.validateCode(data.promoCode);
        if (promo.type === 'PERCENT') {
          const discount = totalAmount.mul(promo.value).div(100);
          totalAmount = totalAmount.sub(discount);
        }
        promoCodeId = promo.id;
        await this.promoService.useCode(data.promoCode);
      }

      // 3. Создание транзакции
      const transaction = await tx.transaction.create({
        data: {
          idempotencyKey: data.idempotencyKey,
          storeId: data.storeId!,
          sellerId: data.sellerId!,
          customerId: data.customerId,
          type: data.type as any,
          paymentMethod: data.paymentMethod as any,
          totalAmount,
          note: data.note,
          promoCodeId,
          items: {
            create: transactionItems,
          },
        },
      });

      // 4. Обновление долга клиента (Debt Logic)
      if (data.paymentMethod === 'DEBT' && data.customerId) {
        await tx.customer.update({
          where: { id: data.customerId },
          data: { totalDebt: { increment: totalAmount } },
        });
      }

      // 5. Запись в Кассу (Cash Integrity)
      const lastCashLog = await tx.cashLog.findFirst({
        where: { storeId: data.storeId! },
        orderBy: { createdAt: 'desc' },
      });

      const lastBalance = lastCashLog?.balanceAfter || new Prisma.Decimal(0);
      const transactionAmount =
        data.type === 'SALE' ? totalAmount : totalAmount.neg();

      // If it's a DEBT sale, it doesn't affect the physical cash in the box immediately
      const cashFlow =
        data.paymentMethod === 'DEBT'
          ? new Prisma.Decimal(0)
          : transactionAmount;
      const newBalance = lastBalance.add(cashFlow);

      await tx.cashLog.create({
        data: {
          storeId: data.storeId!,
          transactionId: transaction.id,
          amount: cashFlow,
          balanceAfter: newBalance,
        },
      });

      return { transaction, lowStockAlerts };
    });

    const { transaction, lowStockAlerts } = result;

    // Send Main Sale Notification
    this.telegramService
      .notifyStoreManagers(
        data.storeId!,
        `💰 <b>Фурӯши нав!</b>\n\n` +
          `🏢 Мағоза: ${data.storeId}\n` +
          `💵 Маблағ: ${transaction.totalAmount} TJS\n` +
          `💳 Намуд: ${data.paymentMethod}\n` +
          `👤 Фурӯшанда: ${data.sellerId}\n` +
          `📅 Сана: ${new Date().toLocaleString()}`,
      )
      .catch((e) => console.error('Telegram notification failed', e));

    // Send Low Stock Alerts
    for (const alert of lowStockAlerts) {
      this.telegramService
        .notifyStoreManagers(data.storeId!, alert)
        .catch((e) => console.error('Low stock alert failed', e));
    }

    return transaction;
  }

  async findAll(storeId: string) {
    return this.prisma.transaction.findMany({
      where: { storeId },
      include: {
        items: { include: { product: true } },
        seller: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
