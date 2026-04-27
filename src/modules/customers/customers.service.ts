import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class CustomersService {
  constructor(private prisma: PrismaService) {}

  findAll(storeId: string) {
    return this.prisma.customer.findMany({
      where: { storeId, deletedAt: null },
    });
  }

  create(storeId: string, name: string, phone?: string) {
    return this.prisma.customer.create({
      data: { storeId, name, phone },
    });
  }

  update(id: string, data: { name?: string; phone?: string }) {
    return this.prisma.customer.update({
      where: { id },
      data,
    });
  }

  remove(id: string) {
    return this.prisma.customer.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
