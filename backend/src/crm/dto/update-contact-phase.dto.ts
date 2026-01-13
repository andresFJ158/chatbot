import { IsString, IsEnum, IsOptional, IsDateString } from 'class-validator';

export enum CrmPhase {
  INFORMACION = 'informacion',
  INTERESADO = 'interesado',
  COTIZADO = 'cotizado',
  CLIENTE = 'cliente',
  SEGUIMIENTO = 'seguimiento',
  INACTIVO = 'inactivo',
}

export enum ContactRating {
  FRIO = 'frio',
  TIBIO = 'tibio',
  CALIENTE = 'caliente',
}

export class UpdateContactPhaseDto {
  @IsEnum(CrmPhase)
  crmPhase: CrmPhase;

  @IsEnum(ContactRating)
  @IsOptional()
  rating?: ContactRating;

  @IsString()
  @IsOptional()
  assignedAgentId?: string;

  @IsDateString()
  @IsOptional()
  nextContactDate?: string;
}

