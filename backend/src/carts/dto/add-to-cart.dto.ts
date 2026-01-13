import { IsString, IsNotEmpty, IsNumber, Min, IsOptional } from 'class-validator';

export class AddToCartItemDto {
  @IsString()
  @IsNotEmpty()
  productId: string;

  @IsNumber()
  @Min(1)
  quantity: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  unitPrice?: number; // Si no se proporciona, se usa el precio actual del producto
}

export class AddToCartDto {
  @IsString()
  @IsNotEmpty()
  conversationId: string;

  @IsString()
  @IsOptional()
  branchId?: string; // Sucursal seleccionada

  items: AddToCartItemDto[];

  @IsString()
  @IsOptional()
  notes?: string;
}

