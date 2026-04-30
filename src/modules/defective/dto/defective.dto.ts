import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNumber, IsUUID, IsNotEmpty, Min, MaxLength } from 'class-validator';

export class CreateDefectiveDto {
  @ApiProperty({ example: 'uuid-product', description: 'ID-и маҳсулот' })
  @IsUUID()
  productId: string;

  @ApiProperty({ example: 1, description: 'Миқдори корношоям' })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiProperty({ example: 'Вайроншавӣ ҳангоми интиқол', description: 'Сабаби вайроншавӣ' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}
