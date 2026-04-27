import { Module } from '@nestjs/common';
import { PromoService } from './promo.service';
import { PromoController } from './promo.controller';
import { RolesGuard } from '../auth/guards/roles.guard';

@Module({
  controllers: [PromoController],
  providers: [PromoService, RolesGuard],
  exports: [PromoService],
})
export class PromoModule {}
