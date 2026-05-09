import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PrismaService } from '../prisma/prisma.service';

import { ClsService } from 'nestjs-cls';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SystemEvents } from '../events/system-events.enum';

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cls: ClsService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, body, user } = request;

    if (user) {
      this.cls.set('userId', user.id);
      this.cls.set('user', user);
    }

    // We only audit write operations (POST, PATCH, PUT, DELETE)
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(async (data) => {
        if (!user) return; // Only audit authenticated actions

        try {
          const storeId =
            request.headers['x-tenant-id'] || request.user?.storeId || null;
          await this.prisma.auditLog.create({
            data: {
              userId: user.id || user.userId,
              storeId,
              action: `${method} ${url}`,
              entity: this.extractEntity(url),
              entityId: body?.id || data?.id || 'N/A',
              before: body,
              after: data,
            },
          });

          // Alert on sensitive actions (e.g., price updates or store configuration)
          const isSensitive = 
            (method === 'PATCH' && url.includes('/products/')) || 
            (method === 'DELETE' && url.includes('/products/')) ||
            url.includes('/settings') || 
            url.includes('/permissions');

          if (isSensitive) {
            this.eventEmitter.emit(SystemEvents.AUDIT_SENSITIVE_ACTION, {
              storeId,
              action: `${method} ${url}`,
              userName: user.name || user.id,
              details: `Entity: ${this.extractEntity(url)}, ID: ${body?.id || data?.id || 'N/A'}`,
            });
          }
        } catch (error) {
          console.error('Failed to log audit:', error);
        }
      }),
    );
  }

  private extractEntity(url: string): string {
    const parts = url.split('/');
    return parts[parts.length - 2]?.toUpperCase() || 'UNKNOWN';
  }
}
