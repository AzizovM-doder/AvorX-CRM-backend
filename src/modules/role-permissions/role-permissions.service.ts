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
      let defaultPages: string[] = ['/dashboard'];
      if (role === Role.SUPERADMIN) {
        defaultPages = ['/dashboard', '/dashboard/admin', '/dashboard/stores', '/dashboard/subscriptions', '/dashboard/audit', '/dashboard/requests', '/dashboard/promo', '/dashboard/ai-chat', '/dashboard/analytics', '/dashboard/reports', '/dashboard/users', '/dashboard/settings', '/dashboard/permissions'];
      } else if (role === Role.MANAGER) {
        defaultPages = ['/dashboard', '/dashboard/pos', '/dashboard/customers', '/dashboard/inventory', '/dashboard/history', '/dashboard/returns', '/dashboard/defective', '/dashboard/promo', '/dashboard/ai-chat', '/dashboard/analytics', '/dashboard/reports', '/dashboard/users', '/dashboard/stores', '/dashboard/inventory/global', '/dashboard/subscriptions', '/dashboard/settings'];
      } else if (role === Role.SELLER) {
        defaultPages = ['/dashboard', '/dashboard/pos', '/dashboard/customers', '/dashboard/inventory', '/dashboard/history', '/dashboard/returns', '/dashboard/defective', '/dashboard/settings'];
      }

      // Only create if doesn't exist. This prevents overwriting user-defined permissions in the UI.
      const existing = await this.prisma.rolePermission.findUnique({ where: { role } });
      if (!existing) {
        await this.prisma.rolePermission.create({
          data: {
            role,
            pages: defaultPages,
          },
        });
      } else {
        // Optional: Merge new system pages if they are missing from defaults but were recently added to code
        // For now, we respect the DB as the source of truth to avoid the "reverting" bug.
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
