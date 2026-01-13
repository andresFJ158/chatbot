import { Controller, Get, Post, Param, UseGuards } from '@nestjs/common';
import { WhatsAppService } from './whatsapp.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('whatsapp')
export class WhatsAppController {
  constructor(private whatsappService: WhatsAppService) { }

  @Get('phone')
  async getPhoneNumber() {
    // Endpoint público para obtener el número de WhatsApp (usado por ecommerce)
    return await this.whatsappService.getPhoneNumber();
  }

  @Get('status')
  @UseGuards(JwtAuthGuard)
  async getStatus() {
    return await this.whatsappService.getConnectionStatus();
  }

  @Get('qr')
  @UseGuards(JwtAuthGuard)
  async getQR() {
    return await this.whatsappService.getQRCode();
  }

  @Post('reconnect')
  @UseGuards(JwtAuthGuard)
  async reconnect() {
    return await this.whatsappService.reconnect();
  }

  @Post('disconnect')
  @UseGuards(JwtAuthGuard)
  async disconnect() {
    return await this.whatsappService.disconnect();
  }

  @Post('sync-messages/:conversationId')
  @UseGuards(JwtAuthGuard)
  async syncMessages(@Param('conversationId') conversationId: string) {
    return await this.whatsappService.syncMessagesFromWhatsApp(conversationId);
  }

  @Post('send-payment-methods/:conversationId')
  @UseGuards(JwtAuthGuard)
  async sendPaymentMethods(@Param('conversationId') conversationId: string) {
    return await this.whatsappService.sendPaymentMethods(conversationId);
  }
}

