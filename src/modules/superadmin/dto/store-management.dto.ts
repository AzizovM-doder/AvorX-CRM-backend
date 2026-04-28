import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';

export class CreateStoreDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  managerPhone: string;
}

export class UpdateStoreDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsOptional()
  isActive?: boolean;
}
