import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateProductDto, UpdateProductDto, ProductFilterDto } from './dto/product.dto';

import { CurrentUser } from '../auth/decorators/current-user.decorator';

import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

import { LimitsGuard } from '../subscriptions/guards/limits.guard';
import { CheckLimit } from '../subscriptions/decorators/check-limit.decorator';
import { LimitType } from '../subscriptions/constants/limits.constant';

@ApiTags('Маҳсулот')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, LimitsGuard)
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @Roles(Role.SUPERADMIN, Role.MANAGER, Role.SELLER)
  @CheckLimit(LimitType.PRODUCTS)
  @ApiOperation({ summary: 'Илова кардани маҳсулоти нав' })
  @ApiResponse({ status: 201, description: 'Маҳсулот муваффақона илова шуд' })
  create(
    @CurrentUser('storeId') storeId: string,
    @Body() data: CreateProductDto,
  ) {
    return this.productsService.create({ ...data, storeId: storeId });
  }

  @Get()
  @ApiOperation({ summary: 'Рӯйхати ҳамаи маҳсулоти мағоза' })
  @ApiResponse({ status: 200, description: 'Рӯйхати маҳсулоти мағоза' })
  findAll(
    @CurrentUser('userId') userId: string,
    @CurrentUser('storeId') userStoreId: string,
    @CurrentUser('role') role: string,
    @Query() filters: ProductFilterDto,
    @Query('storeId') queryStoreId?: string,
  ) {
    // Managers and SuperAdmins can see all stores if queryStoreId is not provided
    const storeId = queryStoreId || (role === Role.SELLER ? userStoreId : undefined);
    return this.productsService.findAll(storeId, filters, userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Маълумот дар бораи як маҳсулот' })
  @ApiResponse({ status: 200, description: 'Маълумоти маҳсулот' })
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Навсозии маълумоти маҳсулот' })
  @ApiResponse({ status: 200, description: 'Маълумот муваффақона нав шуд' })
  update(@Param('id') id: string, @Body() data: UpdateProductDto) {
    return this.productsService.update(id, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Нобуд кардани маҳсулот (Soft Delete)' })
  @ApiResponse({
    status: 200,
    description: 'Маҳсулот муваффақона нест карда шуд',
  })
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }

  @Get('global/search')
  @Roles(Role.MANAGER, Role.SUPERADMIN)
  @ApiOperation({
    summary: 'Ҷустуҷӯи маҳсулот дар ҳамаи мағозаҳои таҳти идора',
    description: 'Ҷустуҷӯи маҳсулот бо ном ё штрих-код дар ҳамаи мағозаҳое, ки ба менеҷери ҷорӣ вобастаанд.',
  })
  @ApiQuery({ name: 'q', description: 'Матни ҷустуҷӯ (ном ё штрих-код)', type: String })
  @ApiResponse({
    status: 200,
    description: 'Натиҷаҳои ҷустуҷӯ муваффақона дарёфт шуданд',
  })
  globalSearch(
    @Query('q') query: string,
    @CurrentUser('userId') userId: string,
  ) {
    return this.productsService.globalSearch(query, userId);
  }
}
