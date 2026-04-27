import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaService } from './prisma/prisma.service';
import { AuditLogInterceptor } from './interceptors/audit-log.interceptor';
import { ClsModule } from 'nestjs-cls';

@Global()
@Module({
  imports: [ConfigModule, ClsModule.forFeature()],
  providers: [PrismaService, AuditLogInterceptor],
  exports: [PrismaService, AuditLogInterceptor, ClsModule],
})
export class CommonModule {}
