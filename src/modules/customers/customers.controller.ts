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
import { CustomersService } from './customers.service';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateCustomerDto } from './dto/customer.dto';

import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Мизоҷон')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @ApiOperation({
    summary: 'Рӯйхати мизоҷон',
    description:
      'Рӯйхати ҳамаи мизоҷони мағозаи ҷорӣ бо нишон додани маблағи қарзи умумӣ.',
  })
  @ApiResponse({ status: 200, description: 'Рӯйхати мизоҷони мағоза' })
  @ApiResponse({ status: 401, description: 'Авторизатсия талаб карда мешавад' })
  findAll(
    @CurrentUser('storeId') userStoreId: string,
    @Query('storeId') queryStoreId?: string
  ) {
    const storeId = queryStoreId || userStoreId;
    return this.customersService.findAll(storeId);
  }

  @Post()
  @ApiOperation({
    summary: 'Сохтани мизоҷи нав',
    description:
      'Мизоҷи навро ба мағоза илова мекунад. Барои назорати қарзҳо муҳим аст.',
  })
  @ApiResponse({ status: 201, description: 'Мизоҷ муваффақона сохта шуд' })
  @ApiResponse({ status: 400, description: 'Маълумоти нодуруст' })
  create(
    @CurrentUser('storeId') storeId: string,
    @Body() data: CreateCustomerDto,
  ) {
    return this.customersService.create(storeId, data.name, data.phone);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Навсозии маълумоти мизоҷ' })
  @ApiResponse({ status: 200, description: 'Маълумот муваффақона нав шуд' })
  update(@Param('id') id: string, @Body() data: Partial<CreateCustomerDto>) {
    return this.customersService.update(id, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Нест кардани мизоҷ' })
  @ApiResponse({ status: 200, description: 'Мизоҷ муваффақона нест карда шуд' })
  remove(@Param('id') id: string) {
    return this.customersService.remove(id);
  }
}
