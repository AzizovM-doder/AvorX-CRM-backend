import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  UseGuards,
  Query,
} from '@nestjs/common';
import { PromoService } from './promo.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RequireRole } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { CreatePromoDto } from './dto/promo.dto';

import { CurrentUser } from '../auth/decorators/current-user.decorator';

import { RolesGuard } from '../auth/guards/roles.guard';

import { FeatureAccessGuard } from '../auth/guards/feature.guard';
import { FeatureGate } from '../auth/decorators/feature.decorator';

@ApiTags('Promo Codes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, FeatureAccessGuard)
@FeatureGate('PROMO_CODES')
@Controller('promo')
export class PromoController {
  constructor(private readonly promoService: PromoService) {}

  @Get('validate')
  @ApiOperation({ summary: 'Санҷиши промокод' })
  @ApiQuery({ name: 'code', type: String, description: 'Коди промо' })
  @ApiResponse({ status: 200, description: 'Маълумот дар бораи промокод' })
  async validate(@Query('code') code: string) {
    return this.promoService.validateCode(code);
  }

  @Get()
  @RequireRole(Role.SUPERADMIN)
  @ApiOperation({ summary: 'Рӯйхати ҳамаи промокодҳо (SuperAdmin)' })
  @ApiResponse({ status: 200, description: 'Рӯйхати промокодҳо' })
  async findAll() {
    return this.promoService.findAll();
  }

  @Post()
  @RequireRole(Role.SUPERADMIN)
  @ApiOperation({ summary: 'Сохтани промокоди нав (SuperAdmin)' })
  @ApiResponse({ status: 201, description: 'Промокод муваффақона сохта шуд' })
  async create(@Body() data: CreatePromoDto) {
    return this.promoService.create({
      ...data,
      expiresAt: new Date(data.expiresAt),
    });
  }

  @Patch(':id/toggle')
  @RequireRole(Role.SUPERADMIN)
  @ApiOperation({ summary: 'Фаъол/Ғайрифаъол кардани промокод (SuperAdmin)' })
  @ApiResponse({ status: 200, description: 'Ҳолати промокод нав шуд' })
  async toggle(@Param('id') id: string) {
    return this.promoService.toggleActive(id);
  }
}
