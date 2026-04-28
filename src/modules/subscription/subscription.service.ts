import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class SubscriptionService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // SUBSCRIPTION PLANS (SuperAdmin Only)
  // ============================================

  async createPlan(data: any) {
    const existing = await this.prisma.subscriptionPlan.findUnique({
      where: { name: data.name },
    });
    if (existing)
      throw new BadRequestException('Plan with this name already exists');

    return this.prisma.subscriptionPlan.create({
      data: {
        name: data.name,
        price: data.price,
        description: data.description,
        features: data.features,
        color: data.color || 'slate',
        isPopular: data.isPopular || false,
        tier: data.tier,
      },
    });
  }

  async findAllPlans() {
    return this.prisma.subscriptionPlan.findMany({
      orderBy: { price: 'asc' },
    });
  }

  async updatePlan(id: string, data: any) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
    });
    if (!plan) throw new NotFoundException('Plan not found');

    return this.prisma.subscriptionPlan.update({
      where: { id },
      data,
    });
  }

  async deletePlan(id: string) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
    });
    if (!plan) throw new NotFoundException('Plan not found');

    return this.prisma.subscriptionPlan.delete({
      where: { id },
    });
  }
}
