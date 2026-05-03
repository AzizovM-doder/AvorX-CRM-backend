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
        imageUrl: data.imageUrl,
        storeId: storeId as string,
        supplierId: supplierId || null,
      },
    });
  }

  async findAll(storeId?: string, filters?: any, managerId?: string) {
    const { search, minPrice, maxPrice, inStock } = filters || {};
    
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
    };

    if (storeId) {
      where.storeId = storeId;
    } else if (managerId) {
      // If no storeId, search all stores owned by the manager
      const stores = await this.prisma.store.findMany({
        where: { managerId, deletedAt: null },
        select: { id: true },
      });
      const storeIds = stores.map((s) => s.id);
      where.storeId = { in: storeIds };
    } else {
      // If no storeId and no managerId (should not happen for authorized users), return empty
      return [];
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (minPrice !== undefined) {
      where.maxPrice = { ...where.maxPrice as any, gte: Number(minPrice) };
    }

    if (maxPrice !== undefined) {
      where.maxPrice = { ...where.maxPrice as any, lte: Number(maxPrice) };
    }

    if (inStock === 'true') {
      where.quantity = { gt: 0 };
    } else if (inStock === 'false') {
      where.quantity = { lte: 0 };
    }

    return this.prisma.product.findMany({
      where,
      include: {
        store: true,
        supplier: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        store: { select: { name: true } },
        supplier: { select: { name: true } },
      },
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

  async globalSearch(query: string, managerId: string) {
    const stores = await this.prisma.store.findMany({
      where: { managerId, deletedAt: null },
      select: { id: true },
    });
    const storeIds = stores.map((s) => s.id);

    return this.prisma.product.findMany({
      where: {
        storeId: { in: storeIds },
        deletedAt: null,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { barcode: { contains: query, mode: 'insensitive' } },
        ],
      },
      include: {
        store: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    });
  }
}
