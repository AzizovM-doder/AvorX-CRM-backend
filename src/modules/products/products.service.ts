import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateProductDto } from './dto/product.dto';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateProductDto) {
    const { storeId, supplierId, ...data } = dto;
    return this.prisma.product.create({
      data: {
        name: data.name,
        barcode: data.barcode,
        costPrice: data.costPrice,
        minPrice: data.minPrice,
        maxPrice: data.maxPrice,
        quantity: data.quantity,
        minStock: data.minStock,
        description: data.description,
        storeId: storeId as string,
        supplierId: supplierId || null,
      },
    });
  }

  async findAll(storeId: string) {
    if (!storeId) return [];
    return this.prisma.product.findMany({
      where: {
        storeId: storeId,
        deletedAt: null, // Only active products
      },
      include: {
        store: true,
        supplier: true,
      },
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!product || product.deletedAt) {
      throw new NotFoundException('Маҳсулот ёфт нашуд');
    }

    return product;
  }

  async update(id: string, data: Prisma.ProductUpdateInput) {
    await this.findOne(id);
    return this.prisma.product.update({
      where: { id },
      data,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
