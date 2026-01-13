import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Logger,
} from '@nestjs/common';
import { CrmService } from './crm.service';
import { UpdateContactPhaseDto, CrmPhase, ContactRating } from './dto/update-contact-phase.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('crm')
@UseGuards(JwtAuthGuard)
export class CrmController {
  private readonly logger = new Logger(CrmController.name);

  constructor(private crmService: CrmService) {}

  @Patch('contacts/:id/phase')
  async updateContactPhase(
    @Param('id') id: string,
    @Body() updateDto: UpdateContactPhaseDto,
  ) {
    return this.crmService.updateContactPhase(id, updateDto);
  }

  @Get('contacts/by-phase')
  async getContactsByPhase(@Query('phase') phase: CrmPhase) {
    if (!phase) {
      throw new Error('Phase parameter is required');
    }
    return this.crmService.getContactsByPhase(phase);
  }

  @Get('contacts/by-rating')
  async getContactsByRating(@Query('rating') rating: ContactRating) {
    if (!rating) {
      throw new Error('Rating parameter is required');
    }
    return this.crmService.getContactsByRating(rating);
  }

  @Get('contacts/by-agent/:agentId')
  async getContactsByAgent(@Param('agentId') agentId: string) {
    return this.crmService.getContactsByAgent(agentId);
  }

  @Get('contacts/for-recontact')
  async getContactsForRecontact() {
    return this.crmService.getContactsForRecontact();
  }

  @Get('stats')
  async getStats() {
    return this.crmService.getCrmStats();
  }
}

