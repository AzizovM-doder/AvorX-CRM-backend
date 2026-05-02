import { ApiProperty, PartialType } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsUUID,
  Min,
} from 'class-validator';

export class CreateProductDto {
  @ApiProperty({
    example: 'uuid-of-store',
    description: 'ID-и мағоза',
    required: true,
  })
  @IsUUID()
  @IsNotEmpty()
  storeId: string;

  @ApiProperty({ example: 'Coca-Cola 0.5L', description: 'Номи маҳсулот' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    example: '5000123456789',
    description: 'Штрих-код',
    required: false,
  })
  @IsString()
  @IsOptional()
  barcode?: string;

  @ApiProperty({ example: 5.5, description: 'Нархи харид' })
  @IsNumber()
  @Min(0)
  costPrice: number;

  @ApiProperty({ example: 6.0, description: 'Нархи ҳадди ақал (барои фурӯш)' })
  @IsNumber()
  @Min(0)
  minPrice: number;

  @ApiProperty({ example: 7.5, description: 'Нархи фурӯш' })
  @IsNumber()
  @Min(0)
  maxPrice: number;

  @ApiProperty({ example: 100, description: 'Миқдор дар анбор' })
  @IsNumber()
  @IsNotEmpty()
  quantity: number;

  @ApiProperty({
    example: 10,
    description: 'Ҳадди ақалли миқдор барои огоҳинома',
    required: false,
  })
  @IsNumber()
  @IsOptional()
  minStock?: number;

  @ApiProperty({
    example: 'Электроника ва лавозимот',
    description: 'Тавсифи маҳсулот',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    example: 'https://example.com/image.jpg',
    description: 'URL-и акси маҳсулот',
    required: false,
  })
  @IsString()
  @IsOptional()
  imageUrl?: string;

  @ApiProperty({
    example: 'uuid-of-supplier',
    description: 'ID-и таъминкунанда',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  supplierId?: string;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

export class ProductFilterDto {
  @ApiProperty({ 
    required: false, 
    description: 'Ҷустуҷӯ бо ном ё штрих-код (Search by name or barcode)',
    example: 'Coca-Cola'
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiProperty({ 
    required: false, 
    description: 'Нархи ҳадди ақал (Minimum price filter)',
    example: 5.0
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiProperty({ 
    required: false, 
    description: 'Нархи ҳадди аксар (Maximum price filter)',
    example: 50.0
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiProperty({ 
    required: false, 
    description: 'Танҳо маҳсулоти мавҷуда (Filter by stock availability)',
    enum: ['true', 'false'],
    example: 'true'
  })
  @IsOptional()
  inStock?: string; // Query params are strings, we'll convert to boolean
}

