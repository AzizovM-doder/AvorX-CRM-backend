import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { PromoType } from '@prisma/client';

@Injectable()
export class PromoService {
  constructor(private prisma: PrismaService) {}

  async validateCode(code: string) {
    const promo = await this.prisma.promoCode.findUnique({
      where: { code: code.toUpperCase() },
    });

    if (!promo) {
      throw new NotFoundException('Промокод не найден');
    }

    if (!promo.isActive) {
      throw new BadRequestException('Промокод неактивен');
    }

    if (promo.expiresAt < new Date()) {
      throw new BadRequestException('Промокод просрочен');
    }

    if (promo.maxUses && promo.usageCount >= promo.maxUses) {
      throw new BadRequestException('Лимит использования промокода исчерпан');
    }

    return promo;
  }

  async useCode(code: string) {
    const promo = await this.validateCode(code);

    return this.prisma.promoCode.update({
      where: { id: promo.id },
      data: {
        usageCount: { increment: 1 },
      },
    });
  }

  async findAll() {
    return this.prisma.promoCode.findMany({
      orderBy: { expiresAt: 'desc' },
    });
  }

  async create(data: {
    code: string;
    type: PromoType;
    value: number;
    expiresAt: Date;
    maxUses?: number;
  }) {
    return this.prisma.promoCode.create({
      data: {
        ...data,
        code: data.code.toUpperCase(),
      },
    });
  }

  async toggleActive(id: string) {
    const promo = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!promo) throw new NotFoundException('Промокод не найден');

    return this.prisma.promoCode.update({
      where: { id },
      data: { isActive: !promo.isActive },
    });
  }
}
