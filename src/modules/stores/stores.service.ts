import { Injectable, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { LimitsService } from '../subscriptions/limits.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { LimitType } from '../subscriptions/constants/limits.constant';


@Injectable()
export class StoresService {
  constructor(
    private prisma: PrismaService,
    private limitsService: LimitsService,
    private subscriptionsService: SubscriptionsService,
  ) {}

  async createStore(managerId: string, name: string) {
    // Get the manager's current subscription tier
    const subscription = await this.subscriptionsService.getActiveSubscription(managerId);
    const tier = subscription?.tier ?? 'FREE';
    
    // Check the STORES limit
    const limitReached = await this.limitsService.isStoreLimitReached(managerId, tier as any);
    if (limitReached) {
      throw new BadRequestException('STORE_LIMIT_REACHED');
    }

    return this.prisma.store.create({
      data: {
        name,
        managerId,
      },
    });
  }

  async findAll() {
    return this.prisma.store.findMany({
      where: { deletedAt: null },
      include: {
        manager: { select: { name: true, phone: true } },
        _count: { select: { sellers: true, products: true } },
      },
    });
  }

  async findManagedStores(managerId: string) {
    return this.prisma.store.findMany({
      where: { managerId, deletedAt: null },
      include: {
        _count: {
          select: { sellers: true, products: true },
        },
      },
    });
  }

  async findAssignedStore(sellerId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: sellerId },
      select: { storeId: true },
    });
    
    if (!user?.storeId) return [];

    return this.prisma.store.findMany({
      where: { id: user.storeId, deletedAt: null },
      include: {
        _count: {
          select: { sellers: true, products: true },
        },
      },
    });
  }

  async renameStore(storeId: string, managerId: string, newName: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
    });

    if (!store) throw new NotFoundException('Store not found');
    if (store.managerId !== managerId) {
      throw new ForbiddenException('You do not manage this store');
    }

    return this.prisma.store.update({
      where: { id: storeId },
      data: { name: newName },
    });
  }

  async deleteStore(storeId: string, managerId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
    });

    if (!store) throw new NotFoundException('Store not found');
    if (store.managerId !== managerId) {
      throw new ForbiddenException('You do not manage this store');
    }

    // Safeguard: Check for active products
    const activeProducts = await this.prisma.product.count({
      where: {
        storeId,
        deletedAt: null,
      },
    });

    if (activeProducts > 0) {
      throw new BadRequestException('STORE_HAS_INVENTORY');
    }

    // Soft delete the store
    return this.prisma.store.update({
      where: { id: storeId },
      data: { deletedAt: new Date() },
    });
  }
}
