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

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Пользователь не найден');

    const updateData: any = {};

    if (dto.name) updateData.name = dto.name;

    if (dto.phone && dto.phone !== user.phone) {
      const existing = await this.prisma.user.findUnique({
        where: { phone: dto.phone },
      });
      if (existing) throw new ConflictException('Номер телефона уже занят');
      updateData.phone = dto.phone;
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
    const hashedPassword = await bcrypt.hash(data.password, 10);
    return this.prisma.user.create({
      data: {
        ...data,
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
}
