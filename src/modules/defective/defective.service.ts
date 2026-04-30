import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class DefectiveService {
  constructor(private readonly prisma: PrismaService) {}

  async create(reportedBy: string, dto: { productId: string; quantity: number; reason: string }, storeId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: dto.productId },
      });

      if (!product) {
        throw new BadRequestException('Маҳсулот ёфт нашуд');
      }

      if (product.storeId !== storeId) {
        throw new BadRequestException('Ин маҳсулот ба ин мағоза тааллуқ надорад');
      }

      if (dto.quantity > product.quantity) {
        throw new BadRequestException(
          `Миқдори корношоям (${dto.quantity}) аз миқдори анбор (${product.quantity}) зиёд аст`,
        );
      }

      const defective = await tx.defectiveProduct.create({
        data: {
          productId: dto.productId,
          storeId: storeId || product.storeId,
          quantity: dto.quantity,
          reason: dto.reason,
          reportedBy,
        },
      });

      await tx.product.update({
        where: { id: dto.productId },
        data: { quantity: product.quantity - dto.quantity },
      });

      return defective;
    });
  }

  async findAll(storeId: string) {
    return this.prisma.defectiveProduct.findMany({
      where: { storeId },
      include: {
        product: { select: { id: true, name: true, barcode: true } },
        reporter: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
