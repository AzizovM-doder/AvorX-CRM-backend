import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { PurchaseOrderService } from './purchase-order.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { POStatus } from '@prisma/client';

@ApiTags('purchase-orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('purchase-orders')
export class PurchaseOrderController {
  constructor(private readonly poService: PurchaseOrderService) {}

  @Get()
  @ApiOperation({ summary: 'Get all purchase orders for a store' })
  findAll(@Query('storeId') storeId: string) {
    return this.poService.findAll(storeId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get purchase order by ID' })
  findOne(@Param('id') id: string, @Query('storeId') storeId: string) {
    return this.poService.findOne(id, storeId);
  }

  @Post()
  @ApiOperation({ summary: 'Create an idempotent purchase order' })
  create(
    @Query('storeId') storeId: string, 
    @Body() data: { supplierId: string; idempotencyKey: string; items: { productId: string; quantity: number; costPrice: number }[] }
  ) {
    return this.poService.create(storeId, data);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a draft purchase order' })
  update(
    @Param('id') id: string,
    @Query('storeId') storeId: string, 
    @Body() data: { supplierId: string; items: { productId: string; quantity: number; costPrice: number }[] }
  ) {
    return this.poService.update(id, storeId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a draft purchase order' })
  remove(@Param('id') id: string, @Query('storeId') storeId: string) {
    return this.poService.remove(id, storeId);
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Update status of a purchase order (e.g. RECEIVE it)' })
  updateStatus(
    @Param('id') id: string, 
    @Query('storeId') storeId: string, 
    @Body('status') status: POStatus,
    @Request() req: any
  ) {
    const userId = req.user?.id || req.user?.userId;
    return this.poService.updateStatus(id, storeId, status, userId);
  }
}
