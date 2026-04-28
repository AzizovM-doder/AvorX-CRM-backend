import { Injectable, NestMiddleware } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    private readonly cls: ClsService,
    private readonly jwtService: JwtService,
  ) {}

  use(req: any, res: any, next: () => void) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const payload = this.jwtService.decode(token) as any;
        if (payload) {
          this.cls.set('tenantId', payload.storeId);
          this.cls.set('userId', payload.sub);
        }
      } catch (e) {
        // Ignore invalid tokens, let AuthGuard handle it
      }
    }

    // Also check header override
    const headerTenantId = req.headers['x-tenant-id'];
    if (headerTenantId) {
      this.cls.set('tenantId', headerTenantId);
    }

    next();
  }
}
