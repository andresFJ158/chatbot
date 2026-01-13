// src/bot/bot-strict-flow.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * ✅ IMPORTANTE
 * - Mantén los valores del enum como strings estables (los guardas en DB).
 * - Agregamos ESPERANDO_CONFIRMACION para resolver TS2339 y soportar tu flujo real:
 *   "ya mostré resumen+ sucursal + métodos -> solo espero confirmación".
 * - Dejo PAGO como alias/legacy por compatibilidad, pero el flujo recomendado usa ESPERANDO_CONFIRMACION.
 */

export enum BotStage {
  INFORMACION = 'informacion',
  INCENTIVAR_VENTA = 'incentivar_venta',
  NOTA_VENTA = 'nota_venta',

  // ✅ Nuevo stage real para tu flujo
  ESPERANDO_CONFIRMACION = 'esperando_confirmacion',

  // Legacy/compatibilidad (opcional)
  PAGO = 'pago',
}

export enum BotAllowedAction {
  // Stage 1: Información
  COMPANY_INFO = 'company_info',
  BRANCHES_INFO = 'branches_info',
  NEAREST_BRANCH = 'nearest_branch',

  // Stage 2: Incentivar venta
  SHOW_PRODUCTS = 'show_products',
  SHOW_COMBOS = 'show_combos',
  SHOW_PRICES = 'show_prices',

  // Stage 3: Nota de venta / carrito preparado
  CONFIRM_ITEMS = 'confirm_items',
  CREATE_SALES_NOTE = 'create_sales_note',

  // Stage 3.5: Resumen mostrado + esperando confirmación
  SHOW_ORDER_SUMMARY = 'show_order_summary',
  SEND_PAYMENT_METHODS = 'send_payment_methods',
  WAIT_ORDER_CONFIRMATION = 'wait_order_confirmation',

  // Final
  END_BOT_INTERACTION = 'end_bot_interaction',
}

export enum BotForbiddenAction {
  FREE_TEXT_RESPONSE = 'free_text_response',
  CONFIRM_PAYMENT = 'confirm_payment',
  CHANGE_SALES_NOTE_STATE = 'change_sales_note_state',
  OVERRIDE_HUMAN_AGENT = 'override_human_agent',
}

type TransitionMap = Partial<Record<BotStage, Partial<Record<BotAllowedAction, BotStage>>>>;
type AllowedMap = Record<BotStage, readonly BotAllowedAction[]>;

@Injectable()
export class BotStrictFlowService {
  private readonly logger = new Logger(BotStrictFlowService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Obtiene la etapa actual del bot para una conversación
   * - Si no hay botStage guardado, parte de INFORMACION
   * - Si no está en modo BOT -> null
   */
  async getCurrentStage(conversationId: string): Promise<BotStage | null> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { botStage: true, mode: true },
    });

    if (!conversation || conversation.mode !== 'BOT') return null;

    // Si en DB hay algo no reconocido, cae a INFORMACION para no romper el flujo
    const stage = (conversation.botStage as BotStage) || BotStage.INFORMACION;
    return this.isValidStage(stage) ? stage : BotStage.INFORMACION;
  }

  /**
   * Actualiza la etapa del bot para una conversación
   */
  async setStage(conversationId: string, stage: BotStage): Promise<void> {
    if (!this.isValidStage(stage)) {
      this.logger.warn(`[setStage] Invalid stage attempted: ${String(stage)}. Falling back to INFORMACION`);
      stage = BotStage.INFORMACION;
    }

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { botStage: stage },
    });

    this.logger.log(`Bot stage updated for conversation ${conversationId}: ${stage}`);
  }

  /**
   * Verifica si una acción está permitida en la etapa actual
   * - Soporta acciones con sufijos/prefijos (action.includes)
   */
  isActionAllowed(stage: BotStage, action: string): boolean {
    const allowedActions = this.getAllowedActions(stage);
    return allowedActions.some((allowed) => action === allowed || action.includes(allowed));
  }

  /**
   * (Opcional) Verifica si una acción está prohibida explícitamente
   * Útil si quieres bloquear cosas a nivel global.
   */
  isActionForbidden(action: string): boolean {
    return Object.values(BotForbiddenAction).some((forbidden) => action === forbidden || action.includes(forbidden));
  }

  /**
   * Determina la siguiente etapa basada en la acción realizada
   */
  getNextStage(currentStage: BotStage, action: string): BotStage | null {
    const transitions: TransitionMap = {
      [BotStage.INFORMACION]: {
        [BotAllowedAction.SHOW_PRODUCTS]: BotStage.INCENTIVAR_VENTA,
        [BotAllowedAction.SHOW_COMBOS]: BotStage.INCENTIVAR_VENTA,
        [BotAllowedAction.SHOW_PRICES]: BotStage.INCENTIVAR_VENTA,
      },

      [BotStage.INCENTIVAR_VENTA]: {
        [BotAllowedAction.CREATE_SALES_NOTE]: BotStage.NOTA_VENTA,
        [BotAllowedAction.CONFIRM_ITEMS]: BotStage.NOTA_VENTA,
      },

      [BotStage.NOTA_VENTA]: {
        // ✅ cuando ya mostramos resumen/métodos -> solo esperar confirmación
        [BotAllowedAction.SHOW_ORDER_SUMMARY]: BotStage.ESPERANDO_CONFIRMACION,
        [BotAllowedAction.SEND_PAYMENT_METHODS]: BotStage.ESPERANDO_CONFIRMACION,
      },

      [BotStage.ESPERANDO_CONFIRMACION]: {
        // Estado estable: normalmente aquí ya pasas a HUMAN desde BotService
        [BotAllowedAction.WAIT_ORDER_CONFIRMATION]: BotStage.ESPERANDO_CONFIRMACION,
        [BotAllowedAction.END_BOT_INTERACTION]: BotStage.ESPERANDO_CONFIRMACION,
      },

      // legacy
      [BotStage.PAGO]: {
        [BotAllowedAction.SEND_PAYMENT_METHODS]: BotStage.PAGO,
        [BotAllowedAction.END_BOT_INTERACTION]: BotStage.PAGO,
      },
    };

    const stageTransitions = transitions[currentStage];
    if (!stageTransitions) return null;

    // match exact o includes (por si action trae payload tipo "send_payment_methods:xyz")
    for (const [actionKey, nextStage] of Object.entries(stageTransitions)) {
      if (action === actionKey || action.includes(actionKey)) return nextStage as BotStage;
    }

    return null;
  }

  /**
   * Acciones permitidas por etapa
   */
  getAllowedActions(stage: BotStage): BotAllowedAction[] {
    const allowed: AllowedMap = {
      [BotStage.INFORMACION]: [
        BotAllowedAction.COMPANY_INFO,
        BotAllowedAction.BRANCHES_INFO,
        BotAllowedAction.NEAREST_BRANCH,
      ],

      [BotStage.INCENTIVAR_VENTA]: [
        BotAllowedAction.SHOW_PRODUCTS,
        BotAllowedAction.SHOW_COMBOS,
        BotAllowedAction.SHOW_PRICES,
      ],

      [BotStage.NOTA_VENTA]: [
        BotAllowedAction.CONFIRM_ITEMS,
        BotAllowedAction.CREATE_SALES_NOTE,
        // Si tu BotService muestra resumen desde esta etapa, permítelo:
        BotAllowedAction.SHOW_ORDER_SUMMARY,
        BotAllowedAction.SEND_PAYMENT_METHODS,
      ],

      [BotStage.ESPERANDO_CONFIRMACION]: [
        // Aquí idealmente NO deberías volver a "vender", solo: reiterar resumen o esperar confirmación
        BotAllowedAction.SHOW_ORDER_SUMMARY,
        BotAllowedAction.SEND_PAYMENT_METHODS,
        BotAllowedAction.WAIT_ORDER_CONFIRMATION,
        BotAllowedAction.END_BOT_INTERACTION,
      ],

      // legacy (si todavía lo usas)
      [BotStage.PAGO]: [BotAllowedAction.SEND_PAYMENT_METHODS, BotAllowedAction.END_BOT_INTERACTION],
    };

    return (allowed[stage] as BotAllowedAction[]) || [];
  }

  /**
   * Mensaje de fallback cuando el bot no puede responder
   */
  getFallbackMessage(fallbackAction: 'silence_and_escalate' | 'redirect_to_human' = 'silence_and_escalate'): string {
    if (fallbackAction === 'redirect_to_human') {
      return 'Lo siento, no puedo ayudarte con esa consulta. Un agente se pondrá en contacto contigo pronto.';
    }
    return ''; // silencio
  }

  private isValidStage(stage: any): stage is BotStage {
    return Object.values(BotStage).includes(stage);
  }
}
