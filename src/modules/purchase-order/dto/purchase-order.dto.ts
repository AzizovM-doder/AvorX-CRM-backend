import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsArray, ValidateNested, IsNumber, Min, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

class PurchaseOrderItemDto {
  @ApiProperty({ example: 'uuid-of-product', description: 'ID-и маҳсулот' })
  @IsUUID()
  @IsNotEmpty()
  productId: string;

  @ApiProperty({ example: 10, description: 'Миқдор барои фармоиш' })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiProperty({ example: 15.5, description: 'Нархи харид барои як адад' })
  @IsNumber()
  @Min(0)
  costPrice: number;
}

export class CreatePurchaseOrderDto {
  @ApiProperty({ example: 'uuid-of-supplier', description: 'ID-и таъминкунанда' })
  @IsUUID()
  @IsNotEmpty()
  supplierId: string;

  @ApiProperty({ example: 'uuid-for-idempotency', description: 'Калиди идемпотентӣ барои пешгирии такрор' })
  @IsString()
  @IsNotEmpty()
  idempotencyKey: string;

  @ApiProperty({ type: [PurchaseOrderItemDto], description: 'Рӯйхати маҳсулот дар фармоиш' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemDto)
  items: PurchaseOrderItemDto[];
}

export class UpdatePurchaseOrderDto {
  @ApiProperty({ example: 'uuid-of-supplier', description: 'ID-и таъминкунанда', required: false })
  @IsUUID()
  @IsOptional()
  supplierId?: string;

  @ApiProperty({ type: [PurchaseOrderItemDto], description: 'Рӯйхати маҳсулот дар фармоиш', required: false })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemDto)
  items?: PurchaseOrderItemDto[];
}

import { IsOptional } from 'class-validator';
