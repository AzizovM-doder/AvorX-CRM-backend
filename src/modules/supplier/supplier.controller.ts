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
import { SupplierService } from './supplier.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Таъминкунандагон')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('suppliers')
export class SupplierController {
  constructor(private readonly supplierService: SupplierService) {}

  @Get()
  @ApiOperation({ summary: 'Рӯйхати ҳамаи таъминкунандагони мағоза' })
  findAll(@Query('storeId') storeId: string) {
    return this.supplierService.findAll(storeId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Дарёфти таъминкунанда бо ID' })
  findOne(@Param('id') id: string, @Query('storeId') storeId: string) {
    return this.supplierService.findOne(id, storeId);
  }

  @Post()
  @ApiOperation({ summary: 'Илова кардани таъминкунандаи нав' })
  create(
    @Query('storeId') storeId: string,
    @Body() data: { name: string; phone?: string },
  ) {
    return this.supplierService.create(storeId, data);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Навсозии маълумоти таъминкунанда' })
  update(
    @Param('id') id: string,
    @Query('storeId') storeId: string,
    @Body() data: { name?: string; phone?: string },
  ) {
    return this.supplierService.update(id, storeId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Нест кардани таъминкунанда (Soft Delete)' })
  remove(@Param('id') id: string, @Query('storeId') storeId: string) {
    return this.supplierService.remove(id, storeId);
  }
}
