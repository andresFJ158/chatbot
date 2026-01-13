import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class ConfirmCartDto {
  @IsString()
  @IsNotEmpty()
  branchId: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

