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
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SystemEvents } from '../../common/events/system-events.enum';

@Injectable()
export class TransactionsService {
  constructor(
    private prisma: PrismaService,
    private promoService: PromoService,
    private telegramService: TelegramService,
    private eventEmitter: EventEmitter2,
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
      const lowStockProducts: any[] = [];

      // 1.5 Валидатсияи эзоҳ барои Бозгашт
      if (data.type === 'RETURN' && (!data.note || data.note.trim().length < 3)) {
        throw new BadRequestException('Лутфан сабаби бозгаштро дар эзоҳ нависед');
      }

      // 2. Коркарди маҳсулот (SALE ё RETURN)
      if (data.type === 'SALE' || data.type === 'RETURN') {
        if (!data.items || data.items.length === 0) {
          throw new BadRequestException('Маҳсулот интихоб нашудааст');
        }

        for (const item of data.items) {
          const product = await tx.product.findUnique({
            where: { id: item.productId },
          });

          if (!product) {
            throw new BadRequestException(`Маҳсулот ёфт нашуд: ${item.productId}`);
          }

          const isSale = data.type === 'SALE';
          
          if (isSale && product.quantity < item.quantity) {
            throw new BadRequestException(
              `Маҳсулоти ${product.name} дар анбор кифоя нест`,
            );
          }

          // Нархро мувофиқи minPrice/maxPrice санҷед
          if (isSale) {
            if (item.price === undefined) {
              throw new BadRequestException(
                `Нарх барои ${product.name} ворид карда нашудааст`,
              );
            }
            const itemPrice = new Prisma.Decimal(item.price);
            if (itemPrice.lessThan(product.minPrice)) {
              throw new BadRequestException(
                `Нархи фурӯши ${product.name} набояд аз ${product.minPrice} арзон бошад`,
              );
            }
            if (itemPrice.greaterThan(product.maxPrice)) {
              throw new BadRequestException(
                `Нархи фурӯши ${product.name} набояд аз ${product.maxPrice} қиммат бошад`,
              );
            }
          }

          const newQuantity = isSale 
            ? product.quantity - item.quantity 
            : product.quantity + item.quantity;

          // Навсозии бақияи мол
          await tx.product.update({
            where: { id: item.productId },
            data: { quantity: newQuantity },
          });

          // Огоҳӣ дар бораи кам мондани мол (танҳо ҳангоми фурӯш)
          if (isSale && newQuantity <= product.minStock) {
            lowStockProducts.push({
              name: product.name,
              quantity: newQuantity,
              minStock: product.minStock
            });
          }

          const itemPrice = isSale
            ? new Prisma.Decimal(item.price!)
            : (item.price !== undefined ? new Prisma.Decimal(item.price) : product.maxPrice);
          totalAmount = totalAmount.add(itemPrice.mul(item.quantity));
          transactionItems.push({
            productId: product.id,
            quantity: item.quantity,
            priceAtSale: itemPrice,
          });
        }
      } else if (data.type === 'DEBT_PAYMENT') {
        // Барои пардохти қарз маблағи дастӣ истифода мешавад
        if (!data.amount) throw new BadRequestException('Маблағи пардохт ҳатмист');
        totalAmount = new Prisma.Decimal(data.amount);
      }

      // 2.5 Применение промокода (танҳо ҳангоми фурӯш)
      let promoCodeId: string | undefined;
      if (data.type === 'SALE' && data.promoCode) {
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
      if (data.customerId) {
        if (data.type === 'SALE' && data.paymentMethod === 'DEBT') {
          // Иловаи қарз
          await tx.customer.update({
            where: { id: data.customerId },
            data: { totalDebt: { increment: totalAmount } },
          });
        } else if (data.type === 'DEBT_PAYMENT') {
          // Кам кардани қарз
          await tx.customer.update({
            where: { id: data.customerId },
            data: { totalDebt: { decrement: totalAmount } },
          });
        } else if (data.type === 'RETURN') {
          // Бозгашти қарз: кам кардани қарзи мизоҷ
          // Гирифтани қарзи кунунии мизоҷ
          const customer = await tx.customer.findUnique({
            where: { id: data.customerId },
            select: { totalDebt: true },
          });
          
          if (customer) {
            const currentDebt = new Prisma.Decimal(customer.totalDebt);
            // Кам кардани қарз, вале на камтар аз 0
            const debtToReduce = Prisma.Decimal.min(totalAmount, currentDebt);
            
            if (debtToReduce.greaterThan(0)) {
              await tx.customer.update({
                where: { id: data.customerId },
                data: { totalDebt: { decrement: debtToReduce } },
              });
            }
          }
        }
      }

      // 5. Запись в Кассу (Cash Integrity)
      const lastCashLog = await tx.cashLog.findFirst({
        where: { storeId: data.storeId! },
        orderBy: { createdAt: 'desc' },
      });

      const lastBalance = lastCashLog?.balanceAfter || new Prisma.Decimal(0);
      
      let cashFlow = new Prisma.Decimal(0);
      if (data.type === 'SALE') {
        cashFlow = data.paymentMethod === 'DEBT' ? new Prisma.Decimal(0) : totalAmount;
      } else if (data.type === 'RETURN') {
        // Бозгашт: агар фурӯши аслӣ НАҚД/КАРТ буд, аз касса мебарояд
        // Агар фурӯши аслӣ ҚАРЗ буд, танҳо он қисми нақд ки пардохт шуда буд мебарояд
        const originalMethod = data.originalPaymentMethod || data.paymentMethod;
        if (originalMethod === 'DEBT') {
          // Барои қарз, маблағи аз касса баромадан = ҳаҷми бозгашт - қарзи камшуда
          // Яъне он қисми нақд ки мизоҷ пардохт карда буд
          const customer = await tx.customer.findUnique({
            where: { id: data.customerId! },
            select: { totalDebt: true },
          });
          const currentDebt = new Prisma.Decimal(customer?.totalDebt || 0);
          const debtReduced = Prisma.Decimal.min(totalAmount, currentDebt);
          const cashRefund = totalAmount.sub(debtReduced); // Нақд баргардонда мешавад
          cashFlow = cashRefund.neg();
        } else {
          // Барои нақд/карта, ҳама маблағ бармегардад
          cashFlow = totalAmount.neg();
        }
      } else if (data.type === 'DEBT_PAYMENT') {
        cashFlow = totalAmount; // Мизоҷ пул овард
      }

      const newBalance = lastBalance.add(cashFlow);

      await tx.cashLog.create({
        data: {
          storeId: data.storeId!,
          transactionId: transaction.id,
          amount: cashFlow,
          balanceAfter: newBalance,
        },
      });

      // Гирифтани маълумоти пурра дар бораи транзаксия барои огоҳинома
      const fullTransaction = await tx.transaction.findUnique({
        where: { id: transaction.id },
        include: {
          store: { select: { name: true } },
          seller: { select: { name: true } },
          customer: { select: { name: true, totalDebt: true } },
        },
      });

      return { transaction: fullTransaction, lowStockProducts };
    });

    const { transaction, lowStockProducts } = result;
    if (!transaction) throw new ConflictException('Transaction not found after creation');

    // Emit Transaction Created Event
    this.eventEmitter.emit(SystemEvents.TRANSACTION_CREATED, {
      transactionId: transaction.id,
      storeId: transaction.storeId,
      storeName: transaction.store?.name || transaction.storeId,
      type: transaction.type,
      totalAmount: transaction.totalAmount.toString(),
      paymentMethod: transaction.paymentMethod,
      sellerId: transaction.sellerId,
      sellerName: transaction.seller?.name || transaction.sellerId,
      customer: transaction.customer ? {
        name: transaction.customer.name,
        remainingDebt: transaction.customer.totalDebt.toString(),
      } : null,
    });

    // Emit Low Stock Events
    for (const p of lowStockProducts) {
      this.eventEmitter.emit(SystemEvents.PRODUCT_LOW_STOCK, {
        storeId: data.storeId,
        productName: p.name,
        quantity: p.quantity,
        minStock: p.minStock,
      });
    }

    return transaction;
  }

  async findAll(storeId?: string, sellerId?: string) {
    const where: Prisma.TransactionWhereInput = {};
    
    if (storeId) {
      where.storeId = storeId;
    }

    if (sellerId) {
      where.sellerId = sellerId;
    }

    return this.prisma.transaction.findMany({
      where,
      include: {
        items: { include: { product: true } },
        seller: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
