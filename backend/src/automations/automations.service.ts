import { Injectable, NotFoundException, Logger, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAutomationDto } from './dto/create-automation.dto';
import { UpdateAutomationDto } from './dto/update-automation.dto';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { CrmService } from '../crm/crm.service';
import { AutomationTrigger, AutomationAction } from './dto/create-automation.dto';

@Injectable()
export class AutomationsService {
  private readonly logger = new Logger(AutomationsService.name);

  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WhatsAppService))
    private whatsappService: WhatsAppService,
    @Inject(forwardRef(() => CrmService))
    private crmService: CrmService,
  ) {}

  async create(createDto: CreateAutomationDto) {
    return this.prisma.automation.create({
      data: createDto,
    });
  }

  async findAll(includeInactive = false) {
    return this.prisma.automation.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(id: string) {
    const automation = await this.prisma.automation.findUnique({
      where: { id },
    });

    if (!automation) {
      throw new NotFoundException('Automation not found');
    }

    return automation;
  }

  async update(id: string, updateDto: UpdateAutomationDto) {
    await this.findOne(id);

    return this.prisma.automation.update({
      where: { id },
      data: updateDto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.automation.delete({
      where: { id },
    });
  }

  /**
   * Ejecuta automatizaciones activas para un trigger específico
   */
  async executeAutomations(
    trigger: AutomationTrigger,
    context: {
      orderId?: string;
      contactId?: string;
      oldPhase?: string;
      newPhase?: string;
    },
  ) {
    this.logger.log(`Executing automations for trigger: ${trigger}`);

    const automations = await this.prisma.automation.findMany({
      where: {
        trigger,
        isActive: true,
      },
      orderBy: { order: 'asc' },
    });

    for (const automation of automations) {
      try {
        await this.executeAutomation(automation, context);
      } catch (error) {
        this.logger.error(`Error executing automation ${automation.id}:`, error);
        // Continuar con las siguientes automatizaciones aunque una falle
      }
    }
  }

  private async executeAutomation(
    automation: any,
    context: {
      orderId?: string;
      contactId?: string;
      oldPhase?: string;
      newPhase?: string;
    },
  ) {
    this.logger.debug(`Executing automation: ${automation.id} - ${automation.action}`);

    switch (automation.action) {
      case AutomationAction.SEND_WHATSAPP_MESSAGE:
        await this.executeSendMessage(automation, context);
        break;

      case AutomationAction.UPDATE_CONTACT_PHASE:
        await this.executeUpdatePhase(automation, context);
        break;

      default:
        this.logger.warn(`Unknown automation action: ${automation.action}`);
    }
  }

  private async executeSendMessage(
    automation: any,
    context: { orderId?: string; contactId?: string },
  ) {
    if (!automation.message) {
      this.logger.warn(`Automation ${automation.id} has no message configured`);
      return;
    }

    // Obtener el contacto desde el contexto
    let contactId = context.contactId;

    // Si tenemos orderId, obtener el contacto desde la orden
    if (!contactId && context.orderId) {
      const order = await this.prisma.order.findUnique({
        where: { id: context.orderId },
        select: { userId: true },
      });
      contactId = order?.userId || undefined;
    }

    if (!contactId) {
      this.logger.warn(`Cannot send message: no contact ID in context`);
      return;
    }

    const contact = await this.prisma.user.findUnique({
      where: { id: contactId },
      select: { phone: true, whatsappJid: true },
    });

    if (!contact || (!contact.phone && !contact.whatsappJid)) {
      this.logger.warn(`Cannot send message: contact ${contactId} has no phone or JID`);
      return;
    }

    // Personalizar mensaje con contexto de la orden si está disponible
    let message = automation.message;
    if (context.orderId) {
      const order = await this.prisma.order.findUnique({
        where: { id: context.orderId },
        include: {
          items: {
            include: {
              product: true,
              combo: true,
            },
          },
        },
      });

      if (order) {
        // Reemplazar placeholders en el mensaje
        message = message
          .replace('{orderId}', order.id.substring(0, 8))
          .replace('{total}', order.total.toFixed(2));
      }
    }

    const phoneToSend = contact.whatsappJid || contact.phone;
    if (phoneToSend) {
      await this.whatsappService.sendMessage(phoneToSend, message, false);
      this.logger.log(`Automation message sent to contact ${contactId}`);
    }
  }

  private async executeUpdatePhase(
    automation: any,
    context: { contactId?: string; newPhase?: string },
  ) {
    if (!automation.targetPhase) {
      this.logger.warn(`Automation ${automation.id} has no targetPhase configured`);
      return;
    }

    if (!context.contactId) {
      this.logger.warn(`Cannot update phase: no contact ID in context`);
      return;
    }

    await this.crmService.updateContactPhase(context.contactId, {
      crmPhase: automation.targetPhase as any,
    });

    this.logger.log(`Automation updated contact ${context.contactId} phase to ${automation.targetPhase}`);
  }
}

