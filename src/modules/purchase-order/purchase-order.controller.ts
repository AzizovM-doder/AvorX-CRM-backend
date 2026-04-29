import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { PurchaseOrderService } from './purchase-order.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { POStatus } from '@prisma/client';

@ApiTags('Фармоишҳои харид')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('purchase-orders')
export class PurchaseOrderController {
  constructor(private readonly poService: PurchaseOrderService) {}

  @Post('ai-suggest')
  @ApiOperation({ summary: 'Эҷоди лоиҳаҳои фармоиш дар асоси таҳлили AI' })
  generateFromAI(@Query('storeId') storeId: string) {
    return this.poService.generateDraftsFromAI(storeId);
  }

  @Get()
  @ApiOperation({ summary: 'Рӯйхати ҳамаи фармоишҳои харид барои мағоза' })
  findAll(@Query('storeId') storeId: string) {
    return this.poService.findAll(storeId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Дарёфти фармоиши харид бо ID' })
  findOne(@Param('id') id: string, @Query('storeId') storeId: string) {
    return this.poService.findOne(id, storeId);
  }

  @Post()
  @ApiOperation({ summary: 'Эҷод кардани фармоиши хариди идемпотентӣ' })
  create(
    @Query('storeId') storeId: string,
    @Body()
    data: {
      supplierId: string;
      idempotencyKey: string;
      items: { productId: string; quantity: number; costPrice: number }[];
    },
  ) {
    return this.poService.create(storeId, data);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Навсозии лоиҳаи (draft) фармоиши харид' })
  update(
    @Param('id') id: string,
    @Query('storeId') storeId: string,
    @Body()
    data: {
      supplierId: string;
      items: { productId: string; quantity: number; costPrice: number }[];
    },
  ) {
    return this.poService.update(id, storeId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Нест кардани лоиҳаи фармоиши харид' })
  remove(@Param('id') id: string, @Query('storeId') storeId: string) {
    return this.poService.remove(id, storeId);
  }

  @Put(':id/status')
  @ApiOperation({
    summary: 'Навсозии ҳолати фармоиши харид (масалан, ҚАБУЛ КАРДАН)',
  })
  updateStatus(
    @Param('id') id: string,
    @Query('storeId') storeId: string,
    @Body('status') status: POStatus,
    @Request() req: any,
  ) {
    const userId = req.user?.id || req.user?.userId;
    return this.poService.updateStatus(id, storeId, status, userId);
  }
}
