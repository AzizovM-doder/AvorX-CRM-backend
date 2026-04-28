import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreatePromoDto, UpdatePromoDto } from './dto/promo.dto';

@Injectable()
export class PromoService {
  constructor(private readonly prisma: PrismaService) {}

  async create(storeId: string, dto: CreatePromoDto) {
    if (!storeId)
      throw new BadRequestException(
        'storeId is required to create a promo code',
      );

    // Ensure code is unique per store, or globally? Schema says `@unique` on `code` globally!
    const existing = await this.prisma.promoCode.findUnique({
      where: { code: dto.code },
    });
    if (existing) {
      throw new BadRequestException('Promo code already exists');
    }

    return this.prisma.promoCode.create({
      data: {
        storeId,
        code: dto.code.toUpperCase(),
        type: dto.type,
        value: dto.value,
        maxUses: dto.maxUses,
        expiresAt: new Date(dto.expiresAt),
        isActive: dto.isActive ?? true,
      },
    });
  }

  async findAll(storeId?: string) {
    // If storeId provided, filter by store. Else return all (for superadmin)
    return this.prisma.promoCode.findMany({
      where: storeId ? { storeId } : undefined,
      orderBy: { expiresAt: 'desc' },
      include: { store: { select: { name: true } } },
    });
  }

  async findOne(id: string) {
    const promo = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!promo) throw new NotFoundException('Promo code not found');
    return promo;
  }

  async update(id: string, dto: UpdatePromoDto) {
    await this.findOne(id);

    const data: any = { ...dto };
    if (dto.expiresAt) data.expiresAt = new Date(dto.expiresAt);
    if (dto.code) data.code = dto.code.toUpperCase();

    return this.prisma.promoCode.update({
      where: { id },
      data,
    });
  }

  async toggle(id: string) {
    const promo = await this.findOne(id);
    return this.prisma.promoCode.update({
      where: { id },
      data: { isActive: !promo.isActive },
    });
  }

  async validateCode(code: string, storeId?: string) {
    const promo = await this.prisma.promoCode.findUnique({
      where: { code: code.toUpperCase() },
    });
    if (!promo) throw new NotFoundException('Promo code not found');
    if (!promo.isActive)
      throw new BadRequestException('Promo code is inactive');
    if (promo.expiresAt < new Date())
      throw new BadRequestException('Promo code has expired');
    if (promo.maxUses && promo.usageCount >= promo.maxUses)
      throw new BadRequestException('Promo code limit reached');
    if (storeId && promo.storeId !== storeId)
      throw new BadRequestException('Promo code is not valid for this store');
    return promo;
  }

  async useCode(code: string) {
    const promo = await this.prisma.promoCode.findUnique({
      where: { code: code.toUpperCase() },
    });
    if (!promo) return;
    return this.prisma.promoCode.update({
      where: { code: code.toUpperCase() },
      data: { usageCount: { increment: 1 } },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.promoCode.delete({
      where: { id },
    });
  }
}
