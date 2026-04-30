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

      let defaultPages: string[] = ['/dashboard']; // Main dashboard accessible to all
      if (role === Role.SUPERADMIN) {
        defaultPages = [
          '/dashboard',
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
          '/dashboard',
          '/dashboard/pos',
          '/dashboard/customers',
          '/dashboard/inventory',
          '/dashboard/history',
          '/dashboard/returns',
          '/dashboard/defective',
          '/dashboard/promo',
          '/dashboard/ai-chat',
          '/dashboard/analytics',
          '/dashboard/reports',
          '/dashboard/users',
          '/dashboard/subscriptions',
          '/dashboard/settings',
        ];
      } else if (role === Role.SELLER) {
        defaultPages = [
          '/dashboard',
          '/dashboard/pos',
          '/dashboard/customers',
          '/dashboard/history',
          '/dashboard/returns',
          '/dashboard/defective',
          '/dashboard/settings',
        ];
      }

      if (!existing) {
        await this.prisma.rolePermission.create({
          data: {
            role,
            pages: defaultPages,
          },
        });
      } else {
        // Migration: ensure existing rows get new pages
        const newPages = ['/dashboard', '/dashboard/history', '/dashboard/returns', '/dashboard/defective'];
        if (role === Role.MANAGER) {
          newPages.push('/dashboard/subscriptions');
        }
        const pagesToAdd = newPages.filter(p => !existing.pages.includes(p));
        if (pagesToAdd.length > 0) {
          await this.prisma.rolePermission.update({
            where: { role },
            data: { pages: [...existing.pages, ...pagesToAdd] },
          });
        }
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
        '/dashboard',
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
