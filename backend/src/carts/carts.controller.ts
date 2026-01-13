import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { CartsService } from './carts.service';
import { AddToCartDto } from './dto/add-to-cart.dto';
import { UpdateCartDto, UpdateCartItemDto } from './dto/update-cart.dto';
import { ConfirmCartDto } from './dto/confirm-cart.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('carts')
export class CartsController {
  private readonly logger = new Logger(CartsController.name);

  constructor(private readonly cartsService: CartsService) {}

  @Get('conversation/:conversationId')
  @UseGuards(JwtAuthGuard)
  async getCart(@Param('conversationId') conversationId: string) {
    return await this.cartsService.getOrCreateCart(conversationId);
  }

  @Get('conversation/:conversationId/summary')
  @UseGuards(JwtAuthGuard)
  async getCartSummary(@Param('conversationId') conversationId: string) {
    return await this.cartsService.getCartSummary(conversationId);
  }

  @Post('conversation/:conversationId/items')
  @UseGuards(JwtAuthGuard)
  async addToCart(
    @Param('conversationId') conversationId: string,
    @Body() addToCartDto: { items: Array<{ productId: string; quantity: number; unitPrice?: number }> },
  ) {
    return await this.cartsService.addToCart(conversationId, addToCartDto.items);
  }

  @Patch('conversation/:conversationId')
  @UseGuards(JwtAuthGuard)
  async updateCart(
    @Param('conversationId') conversationId: string,
    @Body() updateDto: UpdateCartDto,
  ) {
    return await this.cartsService.updateCart(conversationId, updateDto);
  }

  @Patch('conversation/:conversationId/items/:itemId')
  @UseGuards(JwtAuthGuard)
  async updateCartItem(
    @Param('conversationId') conversationId: string,
    @Param('itemId') itemId: string,
    @Body() updateDto: UpdateCartItemDto,
  ) {
    return await this.cartsService.updateCartItem(conversationId, itemId, updateDto);
  }

  @Delete('conversation/:conversationId/items/:itemId')
  @UseGuards(JwtAuthGuard)
  async removeFromCart(
    @Param('conversationId') conversationId: string,
    @Param('itemId') itemId: string,
  ) {
    return await this.cartsService.removeFromCart(conversationId, itemId);
  }

  @Post('conversation/:conversationId/confirm')
  async confirmCart(
    @Param('conversationId') conversationId: string,
    @Body() confirmDto: ConfirmCartDto,
  ) {
    // Este endpoint NO requiere autenticación porque el cliente confirma desde WhatsApp
    return await this.cartsService.confirmCart(conversationId, confirmDto);
  }

  @Post('conversation/:conversationId/convert-to-order')
  @UseGuards(JwtAuthGuard)
  async convertCartToOrder(
    @Param('conversationId') conversationId: string,
    @Request() req: any,
  ) {
    const agentId = req.user?.id;
    return await this.cartsService.convertCartToOrder(conversationId, agentId);
  }

  @Delete('conversation/:conversationId')
  @UseGuards(JwtAuthGuard)
  async clearCart(@Param('conversationId') conversationId: string) {
    return await this.cartsService.clearCart(conversationId);
  }
}

