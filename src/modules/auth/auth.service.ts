import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../common/prisma/prisma.service';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async login(phone: string, pass: string) {
    const user = await this.prisma.user.findUnique({
      where: { phone },
    });

    if (!user) {
      throw new UnauthorizedException('Телефон ё рамз нодуруст аст');
    }

    // For MVP, we might have plain text in seed, but let's support bcrypt
    const isMatch = (user.password.startsWith('$2a$') || user.password.startsWith('$2b$'))
      ? await bcrypt.compare(pass, user.password)
      : pass === user.password;

    if (!isMatch) {
      throw new UnauthorizedException('Телефон ё рамз нодуруст аст');
    }

    const payload = {
      sub: user.id,
      phone: user.phone,
      role: user.role,
      storeId: user.storeId,
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        storeId: user.storeId,
      },
    };
  }

  async register(data: { phone: string; pass: string; name: string }) {
    const existing = await this.prisma.user.findUnique({
      where: { phone: data.phone },
    });

    if (existing) {
      throw new UnauthorizedException('Ин рақами телефон аллакай сабт шудааст');
    }

    const userCount = await this.prisma.user.count();
    
    // First user is the Platform Owner (SUPERADMIN). 
    // Everyone else who registers publicly is a Tenant Owner (MANAGER).
    // Sellers are created internally by Managers, not via public registration.
    const assignedRole = userCount === 0 ? 'SUPERADMIN' : 'MANAGER';

    const hashedPassword = await bcrypt.hash(data.pass, 10);

    const user = await this.prisma.user.create({
      data: {
        phone: data.phone,
        password: hashedPassword,
        name: data.name,
        role: assignedRole,
      },
    });

    let storeId: string | null = null;

    if (assignedRole === 'MANAGER') {
      // Create a new Magazine (Tenant) for the Manager
      const store = await this.prisma.store.create({
        data: {
          name: `Мағозаи ${data.name}`,
          managerId: user.id,
        },
      });
      
      storeId = store.id;
      
      // Assign the new Manager to their Magazine
      await this.prisma.user.update({
        where: { id: user.id },
        data: { storeId: store.id },
      });
    }
    // SUPERADMIN does not get a specific store. They manage the platform.

    const payload = {
      sub: user.id,
      phone: user.phone,
      role: user.role,
      storeId: storeId,
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        storeId: storeId,
      },
    };
  }

  async generateTelegramToken(userId: string) {
    const token = Math.random().toString(36).substring(2, 12).toUpperCase();
    await this.prisma.user.update({
      where: { id: userId },
      data: { telegramToken: token },
    });
    return { token };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        storeId: true,
        telegramChatId: true,
      },
    });
    return user;
  }
}
