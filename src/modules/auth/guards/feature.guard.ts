import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../../common/prisma/prisma.service';
import { FEATURE_KEY } from '../decorators/feature.decorator';

@Injectable()
export class FeatureAccessGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredFeature = this.reflector.getAllAndOverride<string>(
      FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredFeature) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user) return false;

    // SuperAdmin has access to all features
    if (user.role === 'SUPERADMIN') return true;

    const access = await this.prisma.featureAccess.findFirst({
      where: {
        userId: user.userId || user.sub || user.id,
        feature: requiredFeature,
        enabled: true,
      },
    });

    if (!access) {
      throw new ForbiddenException(
        `Имконияти "${requiredFeature}" барои шумо фаъол нест`,
      );
    }

    return true;
  }
}
