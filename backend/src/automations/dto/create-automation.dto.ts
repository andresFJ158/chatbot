import { IsString, IsEnum, IsOptional, IsBoolean, IsNumber, Min } from 'class-validator';

export enum AutomationTrigger {
  SALES_NOTE_CONFIRMED = 'sales_note_confirmed',
  SALES_NOTE_FINISHED = 'sales_note_finished',
  CONTACT_PHASE_CHANGED = 'contact_phase_changed',
}

export enum AutomationAction {
  SEND_WHATSAPP_MESSAGE = 'send_whatsapp_message',
  UPDATE_CONTACT_PHASE = 'update_contact_phase',
}

export class CreateAutomationDto {
  @IsEnum(AutomationTrigger)
  trigger: AutomationTrigger;

  @IsEnum(AutomationAction)
  action: AutomationAction;

  @IsString()
  @IsOptional()
  message?: string;

  @IsString()
  @IsOptional()
  targetPhase?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsNumber()
  @Min(0)
  @IsOptional()
  order?: number;
}

