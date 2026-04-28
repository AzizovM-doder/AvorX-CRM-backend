import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class SupplierService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(storeId: string) {
    return this.prisma.supplier.findMany({
      where: { storeId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, storeId: string) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id, storeId, deletedAt: null },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');
    return supplier;
  }

  async create(storeId: string, data: { name: string; phone?: string }) {
    return this.prisma.supplier.create({
      data: {
        ...data,
        storeId,
      },
    });
  }

  async update(
    id: string,
    storeId: string,
    data: { name?: string; phone?: string },
  ) {
    await this.findOne(id, storeId);
    return this.prisma.supplier.update({
      where: { id },
      data,
    });
  }

  async remove(id: string, storeId: string) {
    await this.findOne(id, storeId);
    return this.prisma.supplier.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
