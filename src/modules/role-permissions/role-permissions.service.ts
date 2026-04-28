import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Role } from '@prisma/client';

@Injectable()
export class RolePermissionsService implements OnModuleInit {
  constructor(private prisma: PrismaService) {}

  // Seed default permissions on startup
  async onModuleInit() {
    await this.seedPermissions();
  }

  private async seedPermissions() {
    const roles = [Role.SUPERADMIN, Role.MANAGER, Role.SELLER];

    for (const role of roles) {
      const existing = await this.prisma.rolePermission.findUnique({
        where: { role },
      });

      if (!existing) {
        let defaultPages: string[] = [];
        if (role === Role.SUPERADMIN) {
          defaultPages = [
            '/dashboard/admin',
            '/dashboard/stores',
            '/dashboard/subscriptions',
            '/dashboard/audit',
            '/dashboard/requests',
            '/dashboard/promo',
            '/dashboard/ai-chat',
            '/dashboard/analytics',
            '/dashboard/reports',
            '/dashboard/users',
            '/dashboard/settings',
          ];
        } else if (role === Role.MANAGER) {
          defaultPages = [
            '/dashboard/pos',
            '/dashboard/customers',
            '/dashboard/inventory',
            '/dashboard/promo',
            '/dashboard/procurement',
            '/dashboard/ai-chat',
            '/dashboard/analytics',
            '/dashboard/reports',
            '/dashboard/users',
            '/dashboard/settings',
          ];
        } else if (role === Role.SELLER) {
          defaultPages = [
            '/dashboard/pos',
            '/dashboard/customers',
            '/dashboard/settings',
          ];
        }

        await this.prisma.rolePermission.create({
          data: {
            role,
            pages: defaultPages,
          },
        });
      }
    }
  }

  async getPermissionsForRole(role: Role) {
    if (!role) return [];
    const permission = await this.prisma.rolePermission.findUnique({
      where: { role },
    });

    // Always grant SuperAdmin access to everything as fallback, though it's in the DB.
    if (!permission && role === Role.SUPERADMIN) {
      return [
        '/dashboard/admin',
        '/dashboard/stores',
        '/dashboard/subscriptions',
        '/dashboard/audit',
        '/dashboard/requests',
        '/dashboard/promo',
        '/dashboard/ai-chat',
        '/dashboard/analytics',
        '/dashboard/reports',
        '/dashboard/users',
        '/dashboard/settings',
      ];
    }

    return permission?.pages || [];
  }

  async getAllPermissions() {
    return this.prisma.rolePermission.findMany({
      orderBy: { role: 'asc' },
    });
  }

  async updateRolePermissions(role: Role, pages: string[]) {
    return this.prisma.rolePermission.upsert({
      where: { role },
      update: { pages },
      create: { role, pages },
    });
  }
}
