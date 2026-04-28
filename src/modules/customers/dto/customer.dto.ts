import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class CreateCustomerDto {
  @ApiProperty({
    example: 'uuid-of-store',
    description: 'ID-и мағоза',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  storeId?: string;

  @ApiProperty({ example: 'Мизоҷи доимӣ', description: 'Номи мизоҷ' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    example: '992900112233',
    description: 'Рақами телефони мизоҷ',
    required: false,
  })
  @IsString()
  @IsOptional()
  phone?: string;
}
