import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: '992900000000', description: 'Рақами телефон' })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiProperty({ example: '123456', description: 'Рамзи воридшавӣ' })
  @IsString()
  @IsNotEmpty()
  pass: string;
}

export class RegisterDto {
  @ApiProperty({ example: '992900000000', description: 'Рақами телефон' })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiProperty({ example: '123456', description: 'Рамзи воридшавӣ' })
  @IsString()
  @IsNotEmpty()
  pass: string;

  @ApiProperty({ example: 'Иван Иванов', description: 'Номи пурраи корбар' })
  @IsString()
  @IsNotEmpty()
  name: string;
}
