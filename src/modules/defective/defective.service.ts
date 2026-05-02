import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SystemEvents } from '../../common/events/system-events.enum';

@Injectable()
export class DefectiveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  async create(reportedBy: string, dto: { productId: string; quantity: number; reason: string }, storeId?: string) {
    const result = await this.prisma.$transaction(async (tx) => {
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
        include: {
          reporter: { select: { name: true } }
        }
      });

      const newQuantity = product.quantity - dto.quantity;

      await tx.product.update({
        where: { id: dto.productId },
        data: { quantity: newQuantity },
      });

      return { defective, product, newQuantity };
    });

    const { defective, product, newQuantity } = result;

    this.eventEmitter.emit(SystemEvents.DEFECTIVE_PRODUCT_REPORTED, {
      storeId: defective.storeId,
      productName: product.name,
      quantity: defective.quantity,
      reason: defective.reason,
      reporterName: defective.reporter.name,
    });

    if (newQuantity <= product.minStock) {
      this.eventEmitter.emit(SystemEvents.PRODUCT_LOW_STOCK, {
        storeId: defective.storeId,
        productName: product.name,
        quantity: newQuantity,
        minStock: product.minStock,
      });
    }

    return defective;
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
