import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddToCartDto } from './dto/add-to-cart.dto';
import { UpdateCartDto, UpdateCartItemDto } from './dto/update-cart.dto';
import { ConfirmCartDto } from './dto/confirm-cart.dto';
import { OrdersService } from '../orders/orders.service';
import { CreateOrderDto } from '../orders/dto/create-order.dto';
import { WebSocketGateway } from '../websocket/websocket.gateway';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { normalizePhoneNumber } from '../common/utils';

@Injectable()
export class CartsService {
  private readonly logger = new Logger(CartsService.name);

  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => OrdersService))
    private ordersService: OrdersService,
    @Inject(forwardRef(() => WebSocketGateway))
    private websocketGateway: WebSocketGateway,
    @Inject(forwardRef(() => WhatsAppService))
    private whatsappService: WhatsAppService,
  ) {}

  /**
   * Obtiene o crea el carrito de una conversación
   */
  async getOrCreateCart(conversationId: string) {
    let cart = await this.prisma.cart.findUnique({
      where: { conversationId },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
              },
            },
            combo: true,
          },
        },
        branch: true,
        conversation: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!cart) {
      // Verificar que la conversación existe
      const conversation = await this.prisma.conversation.findUnique({
        where: { id: conversationId },
      });

      if (!conversation) {
        throw new NotFoundException('Conversación no encontrada');
      }

      cart = await this.prisma.cart.create({
        data: {
          conversationId,
          status: 'ACTIVE',
        },
        include: {
          items: {
            include: {
              product: {
                include: {
                  category: true,
                },
              },
              combo: true,
            },
          },
          branch: true,
          conversation: {
            include: {
              user: true,
            },
          },
        },
      });

      this.logger.log(`Cart created for conversation ${conversationId}`);
    }

    return cart;
  }

  /**
   * Agrega productos al carrito
   */
  async addToCart(conversationId: string, items: { productId: string; quantity: number; unitPrice?: number }[]) {
    const cart = await this.getOrCreateCart(conversationId);

    if (cart.status !== 'ACTIVE') {
      throw new BadRequestException('No se puede agregar productos a un carrito que ya fue confirmado o convertido');
    }

    const cartItems = [];
    for (const item of items) {
      const product = await this.prisma.product.findUnique({
        where: { id: item.productId },
      });

      if (!product) {
        throw new NotFoundException(`Producto no encontrado: ${item.productId}`);
      }

      if (product.stock < item.quantity) {
        throw new BadRequestException(
          `Stock insuficiente para el producto ${product.name}. Stock disponible: ${product.stock}, solicitado: ${item.quantity}`,
        );
      }

      const unitPrice = item.unitPrice ?? product.price;
      const subtotal = item.quantity * unitPrice;

      // Verificar si el producto ya está en el carrito
      const existingItem = await this.prisma.cartItem.findFirst({
        where: {
          cartId: cart.id,
          productId: item.productId,
        },
      });

      if (existingItem) {
        // Actualizar cantidad y subtotal
        const newQuantity = existingItem.quantity + item.quantity;
        const newSubtotal = newQuantity * unitPrice;

        if (product.stock < newQuantity) {
          throw new BadRequestException(
            `Stock insuficiente para el producto ${product.name}. Stock disponible: ${product.stock}, cantidad en carrito: ${existingItem.quantity}, solicitado: ${item.quantity}`,
          );
        }

        await this.prisma.cartItem.update({
          where: { id: existingItem.id },
          data: {
            quantity: newQuantity,
            subtotal: newSubtotal,
            unitPrice,
          },
        });
      } else {
        // Crear nuevo item
        await this.prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice,
            subtotal,
          },
        });
      }
    }

    // Recalcular y devolver el carrito actualizado
    return this.getOrCreateCart(conversationId);
  }

  /**
   * Actualiza el carrito (sucursal, notas, etc.)
   */
  async updateCart(conversationId: string, updateDto: UpdateCartDto) {
    const cart = await this.getOrCreateCart(conversationId);

    if (cart.status !== 'ACTIVE') {
      throw new BadRequestException('No se puede modificar un carrito que ya fue confirmado o convertido');
    }

    // Verificar que la sucursal existe si se proporciona
    if (updateDto.branchId) {
      const branch = await this.prisma.branch.findUnique({
        where: { id: updateDto.branchId },
      });

      if (!branch) {
        throw new NotFoundException('Sucursal no encontrada');
      }

      if (!branch.isActive) {
        throw new BadRequestException('La sucursal no está activa');
      }
    }

    const updatedCart = await this.prisma.cart.update({
      where: { id: cart.id },
      data: {
        branchId: updateDto.branchId ?? cart.branchId,
        notes: updateDto.notes ?? cart.notes,
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
              },
            },
            combo: true,
          },
        },
        branch: true,
        conversation: {
          include: {
            user: true,
          },
        },
      },
    });

    return updatedCart;
  }

  /**
   * Actualiza un item específico del carrito
   */
  async updateCartItem(conversationId: string, itemId: string, updateDto: UpdateCartItemDto) {
    const cart = await this.getOrCreateCart(conversationId);

    if (cart.status !== 'ACTIVE') {
      throw new BadRequestException('No se puede modificar un carrito que ya fue confirmado o convertido');
    }

    const cartItem = await this.prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cartId: cart.id,
      },
      include: {
        product: true,
      },
    });

    if (!cartItem) {
      throw new NotFoundException('Item del carrito no encontrado');
    }

    // Verificar stock
    if (cartItem.product && cartItem.product.stock < updateDto.quantity) {
      throw new BadRequestException(
        `Stock insuficiente para el producto ${cartItem.product.name}. Stock disponible: ${cartItem.product.stock}, solicitado: ${updateDto.quantity}`,
      );
    }

    const subtotal = updateDto.quantity * cartItem.unitPrice;

    await this.prisma.cartItem.update({
      where: { id: itemId },
      data: {
        quantity: updateDto.quantity,
        subtotal,
      },
    });

    return this.getOrCreateCart(conversationId);
  }

  /**
   * Elimina un item del carrito
   */
  async removeFromCart(conversationId: string, itemId: string) {
    const cart = await this.getOrCreateCart(conversationId);

    if (cart.status !== 'ACTIVE') {
      throw new BadRequestException('No se puede modificar un carrito que ya fue confirmado o convertido');
    }

    const cartItem = await this.prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cartId: cart.id,
      },
    });

    if (!cartItem) {
      throw new NotFoundException('Item del carrito no encontrado');
    }

    await this.prisma.cartItem.delete({
      where: { id: itemId },
    });

    return this.getOrCreateCart(conversationId);
  }

  /**
   * Confirma el carrito por parte del cliente
   * Esto cambia el status a CONFIRMED y notifica a los agentes
   */
  async confirmCart(conversationId: string, confirmDto: ConfirmCartDto) {
    const cart = await this.getOrCreateCart(conversationId);

    if (cart.status !== 'ACTIVE') {
      throw new BadRequestException('El carrito ya fue confirmado o convertido');
    }

    if (cart.items.length === 0) {
      throw new BadRequestException('El carrito está vacío');
    }

    // Verificar que la sucursal existe
    const branch = await this.prisma.branch.findUnique({
      where: { id: confirmDto.branchId },
    });

    if (!branch) {
      throw new NotFoundException('Sucursal no encontrada');
    }

    if (!branch.isActive) {
      throw new BadRequestException('La sucursal no está activa');
    }

    // Actualizar el carrito con la sucursal y confirmarlo
    const confirmedCart = await this.prisma.cart.update({
      where: { id: cart.id },
      data: {
        branchId: confirmDto.branchId,
        status: 'CONFIRMED',
        confirmedAt: new Date(),
        notes: confirmDto.notes ?? cart.notes,
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
              },
            },
            combo: true,
          },
        },
        branch: true,
        conversation: {
          include: {
            user: true,
            assignedAgent: true,
          },
        },
      },
    });

    // Cambiar modo de conversación a HUMAN y agregar tag
    const conversation = await this.prisma.conversation.update({
      where: { id: conversationId },
      data: {
        mode: 'HUMAN',
        tag: 'carrito_confirmado',
        botStage: null,
      },
      include: {
        user: true,
        assignedAgent: {
          select: {
            id: true,
            name: true,
            email: true,
            online: true,
          },
        },
      },
    });

    // Broadcast conversation update para notificar a agentes
    this.websocketGateway.broadcastConversationUpdate(conversation);

    // Broadcast cart confirmation event
    this.websocketGateway.broadcastCartConfirmation({
      cart: confirmedCart,
      conversation,
    });

    this.logger.log(`Cart confirmed for conversation ${conversationId}, notifying agents`);

    return confirmedCart;
  }

  /**
   * El agente convierte el carrito confirmado en un pedido
   */
  async convertCartToOrder(conversationId: string, agentId: string) {
    const cart = await this.getOrCreateCart(conversationId);

    if (cart.status !== 'CONFIRMED') {
      throw new BadRequestException('Solo se pueden convertir carritos confirmados');
    }

    if (!cart.branchId) {
      throw new BadRequestException('El carrito debe tener una sucursal asignada');
    }

    if (cart.items.length === 0) {
      throw new BadRequestException('El carrito está vacío');
    }

    // Calcular totales
    const subtotal = cart.items.reduce((sum, item) => sum + item.subtotal, 0);
    const total = subtotal; // Sin descuentos ni impuestos por ahora

    // Crear el pedido usando OrdersService
    const createOrderDto: CreateOrderDto = {
      branchId: cart.branchId,
      userId: cart.conversation.userId,
      items: cart.items.map((item) => ({
        productId: item.productId!,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: 0,
      })),
      discount: 0,
      tax: 0,
      notes: cart.notes || undefined,
    };

    const order = await this.ordersService.create(createOrderDto, agentId, 'agent');

    // Marcar el carrito como convertido
    await this.prisma.cart.update({
      where: { id: cart.id },
      data: {
        status: 'CONVERTED',
        convertedAt: new Date(),
      },
    });

    this.logger.log(`Cart ${cart.id} converted to order ${order.id} by agent ${agentId}`);

    // Notificar al usuario que el pedido fue creado y enviar métodos de pago
    try {
      const user = cart.conversation.user;
      if (user?.phone) {
        const phone = normalizePhoneNumber(user.phone);
        
        if (phone && phone.length >= 8) {
          // Get active payment methods
          const paymentMethods = await this.prisma.paymentMethod.findMany({
            where: { isActive: true },
            orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
          });

          let notificationMessage = `✅ ¡Tu pedido ha sido creado exitosamente!\n\n` +
            `📦 Pedido #${order.id.substring(0, 8)}\n` +
            `🏢 Sucursal: ${cart.branch?.name || 'N/A'}\n` +
            `📋 Items: ${cart.items.length} productos\n` +
            `💰 Total: Bs.${order.total.toFixed(2)}\n\n` +
            `Estado: Pendiente de Pago\n\n`;

          // Add payment methods information
          if (paymentMethods.length > 0) {
            notificationMessage += `💳 Métodos de Pago Disponibles:\n\n`;

            const qrMethods = paymentMethods.filter(pm => pm.type === 'QR');
            const bankMethods = paymentMethods.filter(pm => pm.type === 'BANK_ACCOUNT');

            if (qrMethods.length > 0) {
              notificationMessage += `📱 QR Code:\n`;
              qrMethods.forEach((pm, idx) => {
                notificationMessage += `${idx + 1}. ${pm.name}`;
                if (pm.description) notificationMessage += ` - ${pm.description}`;
                notificationMessage += `\n`;
              });
              notificationMessage += `\n`;
            }

            if (bankMethods.length > 0) {
              notificationMessage += `🏦 Transferencia Bancaria:\n`;
              bankMethods.forEach((pm, idx) => {
                notificationMessage += `${idx + 1}. ${pm.name}`;
                if (pm.bankName) notificationMessage += ` (${pm.bankName})`;
                if (pm.accountNumber) notificationMessage += `\n   Cuenta: ${pm.accountNumber}`;
                if (pm.accountType) notificationMessage += ` - ${pm.accountType}`;
                if (pm.cci) notificationMessage += `\n   CCI: ${pm.cci}`;
                if (pm.description) notificationMessage += `\n   ${pm.description}`;
                notificationMessage += `\n`;
              });
              notificationMessage += `\n`;
            }

            // Send message to user
            await this.whatsappService.sendMessage(phone, notificationMessage);

            // Send QR images if configured
            const botConfig = await this.prisma.botConfig.findFirst();
            if (botConfig?.autoSendQRImages && qrMethods.length > 0) {
              for (const qrMethod of qrMethods) {
                if (qrMethod.qrImageUrl) {
                  await new Promise(resolve => setTimeout(resolve, 1000)); // Wait between messages
                  const caption = qrMethod.name + (qrMethod.description ? `\n${qrMethod.description}` : '');
                  await this.whatsappService.sendImage(phone, qrMethod.qrImageUrl, caption);
                }
              }
            }

            this.logger.log(`Order confirmation and payment methods sent to ${phone} for order ${order.id}`);
          } else {
            // Send notification without payment methods
            await this.whatsappService.sendMessage(phone, notificationMessage);
          }
        }
      }
    } catch (error) {
      // Don't fail order creation if notification fails
      this.logger.error(`Error sending order notification to user: ${error.message}`);
    }

    return order;
  }

  /**
   * Obtiene el resumen del carrito (totales, etc.)
   */
  async getCartSummary(conversationId: string) {
    const cart = await this.getOrCreateCart(conversationId);

    const subtotal = cart.items.reduce((sum, item) => sum + item.subtotal, 0);
    const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

    return {
      cart,
      subtotal,
      total: subtotal, // Por ahora sin descuentos ni impuestos
      itemCount,
      hasBranch: !!cart.branchId,
      canConfirm: cart.items.length > 0 && !!cart.branchId && cart.status === 'ACTIVE',
    };
  }

  /**
   * Limpia el carrito (elimina todos los items)
   */
  async clearCart(conversationId: string) {
    const cart = await this.getOrCreateCart(conversationId);

    if (cart.status !== 'ACTIVE') {
      throw new BadRequestException('No se puede limpiar un carrito que ya fue confirmado o convertido');
    }

    await this.prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    return this.getOrCreateCart(conversationId);
  }
}

