import { Injectable, NotFoundException, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateContactPhaseDto, CrmPhase, ContactRating } from './dto/update-contact-phase.dto';

@Injectable()
export class CrmService {
  private readonly logger = new Logger(CrmService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Actualiza la fase CRM de un contacto
   * Solo agentes pueden cambiar fases (regla del sistema)
   */
  async updateContactPhase(contactId: string, updateDto: UpdateContactPhaseDto) {
    const contact = await this.prisma.user.findUnique({
      where: { id: contactId },
    });

    if (!contact) {
      throw new NotFoundException('Contacto no encontrado');
    }

    // Validar que el agente asignado existe si se proporciona
    if (updateDto.assignedAgentId) {
      const agent = await this.prisma.agent.findUnique({
        where: { id: updateDto.assignedAgentId },
      });
      if (!agent) {
        throw new BadRequestException('Agente no encontrado');
      }
    }

    // Actualizar fase y campos relacionados
    const updateData: any = {
      crmPhase: updateDto.crmPhase,
      lastInteraction: new Date(),
    };

    if (updateDto.rating) {
      updateData.rating = updateDto.rating;
    }

    if (updateDto.assignedAgentId) {
      updateData.assignedAgentId = updateDto.assignedAgentId;
    }

    if (updateDto.nextContactDate) {
      updateData.nextContactDate = new Date(updateDto.nextContactDate);
    }

    const updated = await this.prisma.user.update({
      where: { id: contactId },
      data: updateData,
      include: {
        assignedAgent: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            orders: true,
            conversations: true,
          },
        },
      },
    });

    this.logger.log(`Contact phase updated: ${contactId} -> ${updateDto.crmPhase}`);

    return updated;
  }

  /**
   * Obtiene contactos por fase CRM
   */
  async getContactsByPhase(phase: CrmPhase) {
    return this.prisma.user.findMany({
      where: {
        crmPhase: phase,
      },
      include: {
        assignedAgent: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            orders: true,
            conversations: true,
          },
        },
      },
      orderBy: {
        lastInteraction: 'desc',
      },
    });
  }

  /**
   * Obtiene contactos por rating
   */
  async getContactsByRating(rating: ContactRating) {
    return this.prisma.user.findMany({
      where: {
        rating: rating,
      },
      include: {
        assignedAgent: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            orders: true,
            conversations: true,
          },
        },
      },
      orderBy: {
        lastInteraction: 'desc',
      },
    });
  }

  /**
   * Obtiene contactos asignados a un agente
   */
  async getContactsByAgent(agentId: string) {
    return this.prisma.user.findMany({
      where: {
        assignedAgentId: agentId,
      },
      include: {
        _count: {
          select: {
            orders: true,
            conversations: true,
          },
        },
      },
      orderBy: {
        nextContactDate: 'asc',
      },
    });
  }

  /**
   * Obtiene contactos que requieren recontacto (nextContactDate <= hoy)
   */
  async getContactsForRecontact() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return this.prisma.user.findMany({
      where: {
        nextContactDate: {
          lte: today,
        },
        crmPhase: {
          not: CrmPhase.INACTIVO,
        },
      },
      include: {
        assignedAgent: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            orders: true,
            conversations: true,
          },
        },
      },
      orderBy: {
        nextContactDate: 'asc',
      },
    });
  }

  /**
   * Obtiene estadísticas CRM
   */
  async getCrmStats() {
    const [total, byPhase, byRating] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.groupBy({
        by: ['crmPhase'],
        _count: true,
      }),
      this.prisma.user.groupBy({
        by: ['rating'],
        _count: true,
        where: {
          rating: {
            not: null,
          },
        },
      }),
    ]);

    const forRecontact = await this.getContactsForRecontact();

    return {
      total,
      byPhase: byPhase.reduce((acc, item) => {
        acc[item.crmPhase || 'sin_fase'] = item._count;
        return acc;
      }, {} as Record<string, number>),
      byRating: byRating.reduce((acc, item) => {
        acc[item.rating || 'sin_rating'] = item._count;
        return acc;
      }, {} as Record<string, number>),
      forRecontact: forRecontact.length,
    };
  }
}

