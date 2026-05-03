import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UsePipes,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ZodValidationPipe } from 'nestjs-zod';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

import { CurrentUser } from '../auth/decorators/current-user.decorator';

import { RolesGuard } from '../auth/guards/roles.guard';

@ApiTags('Транзаксияҳо')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  @UsePipes(ZodValidationPipe)
  @ApiOperation({
    summary: 'Сабти транзаксия (Фурӯш/Бозгашт)',
    description:
      'Амалиёти фурӯш ё бозгашти маҳсулотро дар система сабт мекунад. Истифодаи idempotencyKey ҳатмист.',
  })
  @ApiResponse({ status: 201, description: 'Транзаксия муваффақона сабт шуд' })
  @ApiResponse({
    status: 400,
    description: 'Маълумоти нодуруст ё камбуди мол дар анбор',
  })
  @ApiResponse({
    status: 409,
    description: 'Idempotency Key такрорӣ (Транзаксия аллакай иҷро шудааст)',
  })
  create(@CurrentUser() user: any, @Body() data: CreateTransactionDto) {
    // If storeId is missing in payload, use user's assigned store
    const storeId = data.storeId || user.storeId;

    if (!storeId) {
      throw new BadRequestException('Мағоза (storeId) муайян нашудааст');
    }

    return this.transactionsService.create({
      ...data,
      storeId,
      sellerId: user.id || user.userId,
    });
  }

  @Get()
  @ApiOperation({
    summary: 'Таърихи транзаксияҳои мағоза',
    description: 'Рӯйхати ҳамаи амалиётҳои мағозаи ҷорӣ бо тафсилот. Метавонед аз рӯи фурӯшанда филтр кунед.',
  })
  @ApiResponse({ status: 200, description: 'Рӯйхати ҳамаи амалиётҳо' })
  @ApiResponse({ status: 401, description: 'Авторизатсия талаб карда мешавад' })
  @ApiQuery({ name: 'sellerId', required: false, type: String, description: 'ID-и фурӯшанда барои филтр' })
  findAll(
    @CurrentUser('storeId') userStoreId: string,
    @CurrentUser('role') role: string,
    @Query('sellerId') sellerId?: string,
    @Query('storeId') queryStoreId?: string
  ) {
    // Managers and SuperAdmins can see all stores if queryStoreId is not provided
    const storeId = queryStoreId || (role === 'SELLER' ? userStoreId : undefined);
    return this.transactionsService.findAll(storeId, sellerId);
  }
}
