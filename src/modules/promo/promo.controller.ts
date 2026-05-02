import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PromoService } from './promo.service';
import { CreatePromoDto, UpdatePromoDto } from './dto/promo.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('Промокодҳо')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('promo')
export class PromoController {
  constructor(private readonly promoService: PromoService) {}

  @Post()
  @Roles('SUPERADMIN', 'MANAGER')
  @ApiOperation({ summary: 'Эҷод кардани промокоди нав' })
  create(@Body() dto: CreatePromoDto, @Req() req: any) {
    const storeId = req.user.storeId; // Inferred from JWT
    return this.promoService.create(storeId, dto);
  }

  @Get()
  @Roles('SUPERADMIN', 'MANAGER')
  @ApiOperation({
    summary: 'Дарёфти ҳамаи промокодҳо (барои мағоза филтр мешавад)',
  })
  findAll(@Req() req: any) {
    const storeId =
      req.user.role === 'SUPERADMIN' ? undefined : req.user.storeId;
    return this.promoService.findAll(storeId);
  }

  @Get(':id')
  @Roles('SUPERADMIN', 'MANAGER')
  @ApiOperation({ summary: 'Дарёфти тафсилоти як промокод' })
  @ApiResponse({ status: 200, description: 'Маълумоти промокод дарёфт шуд' })
  findOne(@Param('id') id: string) {
    return this.promoService.findOne(id);
  }

  @Patch(':id')
  @Roles('SUPERADMIN', 'MANAGER')
  @ApiOperation({ summary: 'Навсозии маълумоти промокод' })
  @ApiResponse({ status: 200, description: 'Промокод муваффақона нав шуд' })
  update(@Param('id') id: string, @Body() dto: UpdatePromoDto) {
    return this.promoService.update(id, dto);
  }

  @Patch(':id/toggle')
  @Roles('SUPERADMIN', 'MANAGER')
  @ApiOperation({ summary: 'Фаъол ё ғайрифаъол кардани промокод' })
  @ApiResponse({ status: 200, description: 'Ҳолати промокод иваз шуд' })
  toggle(@Param('id') id: string) {
    return this.promoService.toggle(id);
  }

  @Post('validate')
  @ApiOperation({ summary: 'Санҷиши эътибори промокод' })
  @ApiResponse({ status: 200, description: 'Натиҷаи санҷиш (тахфиф ва эътибор)' })
  @ApiResponse({ status: 404, description: 'Промокод ёфт нашуд ё эътибор надорад' })
  validate(@Body('code') code: string, @Req() req: any) {
    const storeId = req.user.storeId;
    return this.promoService.validateCode(code, storeId);
  }

  @Delete(':id')
  @Roles('SUPERADMIN', 'MANAGER')
  @ApiOperation({ summary: 'Нест кардани промокод' })
  @ApiResponse({ status: 200, description: 'Промокод муваффақона нест карда шуд' })
  remove(@Param('id') id: string) {
    return this.promoService.remove(id);
  }
}
