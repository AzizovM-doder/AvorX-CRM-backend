import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { StoresService } from './stores.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { SkipSubscriptionCheck } from '../subscriptions/decorators/skip-subscription.decorator';

@ApiTags('Мағозаҳо')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@SkipSubscriptionCheck()
@Controller('stores')
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get()
  @Roles(Role.SUPERADMIN, Role.MANAGER, Role.SELLER)
  @ApiOperation({
    summary: 'Рӯйхати мағозаҳо',
    description: 'Дарёфти рӯйхати мағозаҳо вобаста ба ҳуқуқҳои корбар (Ҳама барои Superadmin, мағозаҳои идорашаванда барои Manager, мағозаи вобасташуда барои Seller).',
  })
  @ApiResponse({
    status: 200,
    description: 'Рӯйхати мағозаҳо муваффақона дарёфт шуд',
  })
  async findAll(
    @CurrentUser('userId') userId: string,
    @CurrentUser('role') role: Role,
  ) {
    if (role === Role.SUPERADMIN) {
      return this.storesService.findAll();
    }
    if (role === Role.SELLER) {
      return this.storesService.findAssignedStore(userId);
    }
    return this.storesService.findManagedStores(userId);
  }

  @Post()
  @Roles(Role.MANAGER)
  @ApiOperation({
    summary: 'Сохтани мағозаи нав',
    description: 'Менеҷер мағозаи навро бо санҷиши маҳдудияти нақша месозад.',
  })
  @ApiResponse({ status: 201, description: 'Мағоза муваффақона сохта шуд' })
  @ApiResponse({ status: 400, description: 'Маҳдудияти нақшаи иштирок пурра шудааст' })
  createStore(
    @CurrentUser('userId') userId: string,
    @Body('name') name: string,
  ) {
    return this.storesService.createStore(userId, name);
  }

  @Patch(':id/rename')
  @Roles(Role.MANAGER)
  @ApiOperation({
    summary: 'Иваз кардани номи мағоза',
    description: 'Менеҷер метавонад номи мағозаи худро иваз кунад.',
  })
  @ApiResponse({
    status: 200,
    description: 'Номи мағоза муваффақона иваз карда шуд',
  })
  @ApiResponse({
    status: 403,
    description: 'Шумо ҳуқуқи идоракунии ин мағозаро надоред',
  })
  rename(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
    @Body('name') name: string,
  ) {
    return this.storesService.renameStore(id, userId, name);
  }

  @Delete(':id')
  @Roles(Role.MANAGER)
  @ApiOperation({
    summary: 'Нест кардани мағоза',
    description: 'Менеҷер метавонад мағозаи худро нест кунад, агар он холӣ бошад.',
  })
  @ApiResponse({
    status: 200,
    description: 'Мағоза муваффақона нест карда шуд',
  })
  @ApiResponse({
    status: 400,
    description: 'Мағоза маҳсулот дорад. Аввал маҳсулотро интиқол диҳед.',
  })
  deleteStore(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
  ) {
    return this.storesService.deleteStore(id, userId);
  }
}
