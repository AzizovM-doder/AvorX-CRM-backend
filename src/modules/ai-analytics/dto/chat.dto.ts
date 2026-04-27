import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AIChatDto {
  @ApiProperty({ example: 'Как идут продажи на этой неделе?' })
  @IsString()
  @IsNotEmpty()
  message: string;

  @ApiProperty({ example: 'uuid-of-store' })
  @IsString()
  @IsNotEmpty()
  storeId: string;
}
