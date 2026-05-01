import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}
  
  async findAll() {
    const users = await this.prisma.user.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        phone: true,
        name: true,
        role: true,
        storeId: true,
        assignedStore: { select: { name: true } },
      },
    });
    console.log(`[DEBUG] UsersService.findAll: Found ${users.length} users`);
    users.forEach(u => console.log(` - User: ${u.name}, Role: ${u.role}, Store: ${u.storeId}`));
    return users;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Пользователь не найден');

    const updateData: any = {};

    if (dto.name) updateData.name = dto.name;

    if (dto.phone) {
      const normalizedPhone = dto.phone.replace(/\D/g, '');
      if (normalizedPhone !== user.phone) {
        const existing = await this.prisma.user.findUnique({
          where: { phone: normalizedPhone },
        });
        if (existing) throw new ConflictException('Номер телефона уже занят');
        updateData.phone = normalizedPhone;
      }
    }

    if (dto.password) {
      updateData.password = await bcrypt.hash(dto.password, 10);
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        phone: true,
        name: true,
        role: true,
        storeId: true,
      },
    });
  }

  async getProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        name: true,
        role: true,
        storeId: true,
      },
    });
  }

  async findByStore(storeId: string) {
    return this.prisma.user.findMany({
      where: { storeId, deletedAt: null },
      select: {
        id: true,
        phone: true,
        name: true,
        role: true,
      },
    });
  }

  async createStaff(storeId: string, data: any) {
    const normalizedPhone = data.phone.replace(/\D/g, '');
    
    // Check if user already exists
    const existing = await this.prisma.user.findUnique({
      where: { phone: normalizedPhone },
    });
    if (existing) {
      throw new ConflictException('Ин рақами телефон аллакай банд аст');
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    return this.prisma.user.create({
      data: {
        ...data,
        phone: normalizedPhone,
        password: hashedPassword,
        storeId,
      },
    });
  }

  async removeStaff(id: string, storeId: string) {
    return this.prisma.user.update({
      where: { id, storeId },
      data: { deletedAt: new Date() },
    });
  }

  async findManagedSellers(managerId: string) {
    const stores = await this.prisma.store.findMany({
      where: { managerId },
      select: { id: true },
    });
    const storeIds = stores.map((s) => s.id);

    return this.prisma.user.findMany({
      where: {
        storeId: { in: storeIds },
        role: 'SELLER',
        deletedAt: null,
      },
      select: {
        id: true,
        phone: true,
        name: true,
        role: true,
        storeId: true,
        assignedStore: { select: { name: true } },
      },
    });
  }

  async moveSeller(sellerId: string, targetStoreId: string, managerId: string) {
    // Verify target store is managed by this manager
    const store = await this.prisma.store.findUnique({
      where: { id: targetStoreId },
    });
    if (!store) throw new NotFoundException('Target store not found');
    if (store.managerId !== managerId) {
      throw new ConflictException('You do not manage the target store');
    }

    return this.prisma.user.update({
      where: { id: sellerId, role: 'SELLER' },
      data: { storeId: targetStoreId },
    });
  }

  async getTelegramToken(userId: string) {
    const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    await this.prisma.user.update({
      where: { id: userId },
      data: { telegramToken: token },
    });
    return { token };
  }
}
