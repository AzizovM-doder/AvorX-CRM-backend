import { IsOptional, IsString } from 'class-validator';

export class RejectRequestDto {
  @IsString()
  @IsOptional()
  rejectionReason?: string;
}
