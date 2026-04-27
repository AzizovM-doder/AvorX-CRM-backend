import { ApiProperty } from '@nestjs/swagger';
import { PromoType } from '@prisma/client';
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsNumber,
  IsOptional,
  IsDateString,
} from 'class-validator';

export class CreatePromoDto {
  @ApiProperty({ example: 'SUMMER20', description: 'Коди промо' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({
    enum: PromoType,
    example: PromoType.PERCENT,
    description: 'Намуди тахфиф',
  })
  @IsEnum(PromoType)
  type: PromoType;

  @ApiProperty({ example: 20, description: 'Қимати тахфиф' })
  @IsNumber()
  value: number;

  @ApiProperty({ example: '2026-12-31', description: 'Санаи ба охир расидан' })
  @IsDateString()
  expiresAt: string;

  @ApiProperty({
    example: 100,
    description: 'Лимити истифода',
    required: false,
  })
  @IsNumber()
  @IsOptional()
  maxUses?: number;
}
