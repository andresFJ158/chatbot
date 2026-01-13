import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BranchesService } from '../branches/branches.service';
import { OrdersService } from '../orders/orders.service';
import { CrmService } from '../crm/crm.service';
import { CrmPhase } from '../crm/dto/update-contact-phase.dto';
import { CartsService } from '../carts/carts.service';
import { BotStrictFlowService, BotStage } from './bot-strict-flow.service';
import { WebSocketGateway } from '../websocket/websocket.gateway';
import { AiClientProvider } from './ai-client.provider';
import { BotCacheService } from './bot-cache.service';

type BotConfigLike = Record<string, any>;

@Injectable()
export class BotService {
  private readonly logger = new Logger(BotService.name);

  constructor(
    private prisma: PrismaService,
    private botStrictFlowService: BotStrictFlowService,
    private crmService: CrmService,
    private aiClientProvider: AiClientProvider,
    private botCacheService: BotCacheService,
    @Inject(forwardRef(() => BranchesService))
    private branchesService: BranchesService,
    @Inject(forwardRef(() => OrdersService))
    private ordersService: OrdersService,
    @Inject(forwardRef(() => CartsService))
    private cartsService: CartsService,
    @Inject(forwardRef(() => WebSocketGateway))
    private websocketGateway: WebSocketGateway,
  ) {}

  // --------------------------
  // Helpers: DB schema-safe writes
  // --------------------------

  private async getBotConfigExistingColumns(): Promise<Set<string>> {
    try {
      const rows = await this.prisma.$queryRaw<Array<{ column_name: string }>>(
        Prisma.sql`
          SELECT column_name
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'bot_config'
        `,
      );
      return new Set(rows.map((r) => r.column_name));
    } catch (e: any) {
      this.logger.warn(`[getBotConfigExistingColumns] Could not read information_schema: ${e?.message}`);
      return new Set();
    }
  }

  private filterToExistingColumns<T extends Record<string, any>>(
    data: T,
    existingColumns: Set<string>,
  ): Partial<T> {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined) continue;
      if (existingColumns.size === 0 || existingColumns.has(k)) out[k] = v;
    }
    return out as Partial<T>;
  }

  private normalizeConfig(config: BotConfigLike): BotConfigLike {
    return {
      ...config,

      // Mensajes opcionales (si no existen en DB, quedan null)
      orderSuccessMessage: config.orderSuccessMessage ?? null,
      orderErrorMessage: config.orderErrorMessage ?? null,
      orderNotFoundMessage: config.orderNotFoundMessage ?? null,
      orderPrepareErrorMessage: config.orderPrepareErrorMessage ?? null,
      paymentMethodsMessage: config.paymentMethodsMessage ?? null,
      paymentMethodsNotFoundMessage: config.paymentMethodsNotFoundMessage ?? null,
      locationDefaultMessage: config.locationDefaultMessage ?? null,
      nearestBranchMessage: config.nearestBranchMessage ?? null,
      generalErrorMessage: config.generalErrorMessage ?? null,
      branchNotFoundMessage: config.branchNotFoundMessage ?? null,
      productsRequiredMessage: config.productsRequiredMessage ?? null,
      paymentConfirmationMessage: config.paymentConfirmationMessage ?? null,

      orderConfirmationRequestMessage: config.orderConfirmationRequestMessage ?? null,
      orderConfirmationSuccessMessage: config.orderConfirmationSuccessMessage ?? null,
      orderConfirmationErrorMessage: config.orderConfirmationErrorMessage ?? null,

      cartEmptyMessage: config.cartEmptyMessage ?? null,
      cartSummaryMessage: config.cartSummaryMessage ?? null,
      cartBranchRequiredMessage: config.cartBranchRequiredMessage ?? null,
      cartConfirmInstructionMessage: config.cartConfirmInstructionMessage ?? null,
      cartErrorMessage: config.cartErrorMessage ?? null,

      orderSummaryWithoutBranchMessage: config.orderSummaryWithoutBranchMessage ?? null,
      orderSummaryWithBranchMessage: config.orderSummaryWithBranchMessage ?? null,
      orderSummaryBranchQuestionMessage: config.orderSummaryBranchQuestionMessage ?? null,
      productsNotFoundMessage: config.productsNotFoundMessage ?? null,
      orderPreparationErrorMessage: config.orderPreparationErrorMessage ?? null,

      paymentMethodsQRTitle: config.paymentMethodsQRTitle ?? null,
      paymentMethodsBankTitle: config.paymentMethodsBankTitle ?? null,
      paymentMethodsAvailableTitle: config.paymentMethodsAvailableTitle ?? null,

      companyName: config.companyName ?? process.env.COMPANY_NAME ?? null,
      welcomeMessage: config.welcomeMessage ?? null,
    };
  }

  // --------------------------
  // BOT CONFIG
  // --------------------------

  async getBotConfig(): Promise<BotConfigLike> {
    try {
      this.logger.debug('Getting bot config...');

      let config: any = null;

      // Intento 1: Prisma select “base”
      try {
        config = await this.prisma.botConfig.findFirst({
          select: {
            id: true,
            systemPrompt: true,
            temperature: true,
            maxTokens: true,
            model: true,
            contextMessages: true,
            classificationCategories: true,
            orderInstructions: true,
            locationInstructions: true,
            locationKeywords: true,
            autoCreateOrderOnPaymentRequest: true,
            autoSendQRImages: true,
            notifyOrderStatusChanges: true,
            findNearestBranchOnLocationShare: true,
            showLocationInstructions: true,
            prepareOrderInsteadOfCreate: true,
            extractOrderFromContext: true,
            strictBotFlow: true,
            botFallbackAction: true,
            updatedAt: true,
            updatedBy: true,
          },
        });

        // Intento 1b: campos nuevos por raw (si existen)
        if (config?.id) {
          try {
            const rows = await this.prisma.$queryRawUnsafe<any[]>(
              `SELECT
                "orderSuccessMessage","orderErrorMessage","orderNotFoundMessage",
                "orderPrepareErrorMessage","paymentMethodsMessage","paymentMethodsNotFoundMessage",
                "locationDefaultMessage","nearestBranchMessage","generalErrorMessage",
                "branchNotFoundMessage","productsRequiredMessage","paymentConfirmationMessage",
                "orderConfirmationRequestMessage","orderConfirmationSuccessMessage","orderConfirmationErrorMessage",
                "cartEmptyMessage","cartSummaryMessage","cartBranchRequiredMessage",
                "cartConfirmInstructionMessage","cartErrorMessage","orderSummaryWithoutBranchMessage",
                "orderSummaryWithBranchMessage","orderSummaryBranchQuestionMessage",
                "productsNotFoundMessage","orderPreparationErrorMessage",
                "paymentMethodsQRTitle","paymentMethodsBankTitle","paymentMethodsAvailableTitle",
                "companyName","welcomeMessage"
              FROM bot_config
              WHERE id = $1::uuid
              LIMIT 1`,
              config.id,
            );
            if (rows?.length) config = { ...config, ...rows[0] };
          } catch {
            this.logger.debug('New message fields not available in database yet');
          }
        }
      } catch {
        // Intento 2: raw “base”
        const rows = await this.prisma.$queryRaw<any[]>(
          Prisma.sql`
            SELECT 
              id, "systemPrompt", temperature, "maxTokens", model, "contextMessages", 
              "classificationCategories", "orderInstructions", "locationInstructions", 
              "locationKeywords", "autoCreateOrderOnPaymentRequest", "autoSendQRImages",
              "notifyOrderStatusChanges", "findNearestBranchOnLocationShare", 
              "showLocationInstructions", "prepareOrderInsteadOfCreate", 
              "extractOrderFromContext", "strictBotFlow", "botFallbackAction",
              "updatedAt", "updatedBy",
              "companyName", "welcomeMessage"
            FROM bot_config
            LIMIT 1
          `,
        );
        if (rows?.length) config = rows[0];
      }

      if (!config) {
        this.logger.debug('No bot config found, creating default...');

        const existingColumns = await this.getBotConfigExistingColumns();

        const defaultData = this.filterToExistingColumns(
          {
            systemPrompt:
              'Eres un Asistente Virtual (Chatbot) que ayuda a los clientes a cotizar productos y agregar items a su carrito de compras. Sé directo, amable y conciso. ⚠️ REGLA CRÍTICA: NUNCA inventes información que no tengas. SOLO usa productos, precios, descripciones y sucursales que estén en los datos proporcionados. Si no tienes una información, di claramente que no la tienes disponible. Cuando el usuario mencione productos que quiere comprar, agrégalos al carrito usando la función prepare_order. No expliques lo que no puedes hacer, solo ayuda al cliente a completar su carrito de compras.',
            temperature: 0.7,
            maxTokens: 500,
            model: 'deepseek-chat',
            contextMessages: 5,
            classificationCategories: ['ventas', 'soporte', 'facturacion', 'otros'],
            orderInstructions:
              'INSTRUCCIONES PARA CARRITO DE COMPRAS:\n\n1. Cuando el usuario mencione productos que quiere comprar (quiero comprar, necesito, quiero el, me interesa, etc.):\n   - SIEMPRE usa la función prepare_order para agregar productos al carrito\n   - Si el usuario menciona un producto sin cantidad, usa cantidad 1\n   - Si el usuario menciona cantidad (ej: "3 vinagres", "2 botellas"), usa esa cantidad\n   - Si el usuario menciona sucursal u oficina, inclúyela en branchName\n2. Cuando el usuario proporcione información adicional (cantidad, sucursal) para productos ya mencionados:\n   - Usa prepare_order nuevamente con toda la información completa (productos + cantidades + sucursal si se mencionó)\n3. Después de agregar productos y sucursal al carrito, informa al usuario que puede escribir "Confirmar pedido" o "Confirmar" para confirmar su carrito.\n4. Sé directo y conciso. No expliques limitaciones ni procesos internos. Solo ayuda al cliente a completar su carrito.\n\nIMPORTANTE: Cada vez que el usuario mencione un producto para comprar, DEBES usar la función prepare_order para agregarlo al carrito.',
            locationInstructions:
              'Para mostrarte la **ubicación más cercana** a ti, necesito que compartas tu ubicación en tiempo real.\n\nAbre Google Maps → mantén presionado el punto azul → Compartir ubicación → copia el enlace y pégalo aquí.',
            locationKeywords:
              'ubicación|sucursal|tienda|local|dónde|más cercan|más próxim|necesito.*sucursal|busco.*sucursal',
            autoCreateOrderOnPaymentRequest: false,
            autoSendQRImages: true,
            notifyOrderStatusChanges: true,
            findNearestBranchOnLocationShare: true,
            showLocationInstructions: true,
            prepareOrderInsteadOfCreate: true,
            extractOrderFromContext: true,
            strictBotFlow: true,
            botFallbackAction: 'silence_and_escalate',
            companyName: process.env.COMPANY_NAME || 'Nuestra empresa',
          },
          existingColumns,
        );

        config = await this.prisma.botConfig.create({ data: defaultData as any });
        this.logger.debug('Default bot config created');
      }

      return this.normalizeConfig(config);
    } catch (error: any) {
      this.logger.error(`Error getting bot config: ${error.message}`);
      this.logger.error(`Error stack: ${error.stack}`);
      throw error;
    }
  }

  async updateBotConfig(data: {
    systemPrompt?: string;
    temperature?: number;
    maxTokens?: number;
    model?: string;
    contextMessages?: number;
    classificationCategories?: string[];
    orderInstructions?: string;
    locationInstructions?: string;
    locationKeywords?: string;

    // flags
    autoCreateOrderOnPaymentRequest?: boolean;
    autoSendQRImages?: boolean;
    notifyOrderStatusChanges?: boolean;
    findNearestBranchOnLocationShare?: boolean;
    showLocationInstructions?: boolean;
    prepareOrderInsteadOfCreate?: boolean;
    extractOrderFromContext?: boolean;
    strictBotFlow?: boolean;
    botFallbackAction?: string;

    // mensajes
    orderSuccessMessage?: string;
    orderErrorMessage?: string;
    orderNotFoundMessage?: string;
    orderPrepareErrorMessage?: string;
    paymentMethodsMessage?: string;
    paymentMethodsNotFoundMessage?: string;
    locationDefaultMessage?: string;
    nearestBranchMessage?: string;
    generalErrorMessage?: string;
    branchNotFoundMessage?: string;
    productsRequiredMessage?: string;
    paymentConfirmationMessage?: string;

    orderConfirmationRequestMessage?: string;
    orderConfirmationSuccessMessage?: string;
    orderConfirmationErrorMessage?: string;

    cartEmptyMessage?: string;
    cartSummaryMessage?: string;
    cartBranchRequiredMessage?: string;
    cartConfirmInstructionMessage?: string;
    cartErrorMessage?: string;

    orderSummaryWithoutBranchMessage?: string;
    orderSummaryWithBranchMessage?: string;
    orderSummaryBranchQuestionMessage?: string;
    productsNotFoundMessage?: string;
    orderPreparationErrorMessage?: string;

    paymentMethodsQRTitle?: string;
    paymentMethodsBankTitle?: string;
    paymentMethodsAvailableTitle?: string;

    companyName?: string;
    welcomeMessage?: string;
  }): Promise<BotConfigLike> {
    try {
      this.logger.debug('[updateBotConfig] Iniciando actualización de configuración');

      const existingColumns = await this.getBotConfigExistingColumns();
      const current = await this.prisma.botConfig.findFirst({ select: { id: true } });

      if (!current) {
        const payload = this.filterToExistingColumns(
          {
            ...data,
          },
          existingColumns,
        );
        const created = await this.prisma.botConfig.create({ data: payload as any });
        return this.normalizeConfig(created);
      }

      // Separar campos existentes y nuevos
      const existingFields: Record<string, any> = {};
      const newMessageFields: Record<string, any> = {};
      const companyFields: Record<string, any> = {};

      for (const [key, value] of Object.entries(data)) {
        if (value === undefined) continue;
        if (existingColumns.has(key)) {
          existingFields[key] = value;
        } else if (key === 'companyName' || key === 'welcomeMessage') {
          companyFields[key] = value;
        } else {
          newMessageFields[key] = value;
        }
      }

      // Actualizar campos existentes primero
      let updated: any;
      if (Object.keys(existingFields).length > 0) {
        try {
          updated = await this.prisma.botConfig.update({
            where: { id: current.id },
            data: existingFields as any,
          });
        } catch (updateError: any) {
          if (
            updateError.code === 'P2025' ||
            updateError.code === 'P2022' ||
            updateError.message?.includes('Unknown argument') ||
            updateError.name === 'PrismaClientValidationError'
          ) {
            this.logger.warn('[updateBotConfig] Prisma update failed, falling back to raw SQL for existing fields');
            // Fallback a raw SQL para campos existentes
            const setClauses: string[] = [];
            const values: any[] = [];
            let paramIndex = 1;

            for (const [key, value] of Object.entries(existingFields)) {
              setClauses.push(`"${key}" = $${paramIndex}`);
              values.push(value);
              paramIndex++;
            }

            if (setClauses.length > 0) {
              await this.prisma.$executeRawUnsafe(
                `UPDATE bot_config SET ${setClauses.join(', ')} WHERE id = $${paramIndex}::uuid`,
                ...values,
                current.id,
              );
            }
            updated = await this.prisma.botConfig.findUnique({ where: { id: current.id } });
          } else {
            throw updateError;
          }
        }
      } else {
        updated = await this.prisma.botConfig.findUnique({ where: { id: current.id } });
      }

      // Actualizar companyName y welcomeMessage con raw SQL si no están en Prisma Client
      if (Object.keys(companyFields).length > 0) {
        try {
          const setClauses: string[] = [];
          const values: any[] = [];
          let paramIndex = 1;

          for (const [key, value] of Object.entries(companyFields)) {
            if (existingColumns.has(key)) {
              // Si existe en DB, intentar con Prisma primero
              try {
                await this.prisma.botConfig.update({
                  where: { id: current.id },
                  data: { [key]: value } as any,
                });
              } catch {
                // Fallback a raw SQL
                setClauses.push(`"${key}" = $${paramIndex}`);
                values.push(value);
                paramIndex++;
              }
          } else {
              // Si no existe en DB, usar raw SQL
              setClauses.push(`"${key}" = $${paramIndex}`);
              values.push(value);
              paramIndex++;
            }
          }

          if (setClauses.length > 0) {
            await this.prisma.$executeRawUnsafe(
              `UPDATE bot_config SET ${setClauses.join(', ')} WHERE id = $${paramIndex}::uuid`,
              ...values,
              current.id,
            );
          }
        } catch (sqlError: any) {
          if (sqlError.code === '42703') {
            this.logger.warn(
              `[updateBotConfig] Columnas companyName/welcomeMessage no existen en la base de datos. Ejecuta: npx prisma migrate dev && npx prisma generate`,
            );
          } else {
            this.logger.error(`[updateBotConfig] Error actualizando companyName/welcomeMessage: ${sqlError.message}`);
          }
        }
      }

      // Actualizar otros campos nuevos con raw SQL
      if (Object.keys(newMessageFields).length > 0) {
        try {
          const setClauses: string[] = [];
          const values: any[] = [];
          let paramIndex = 1;

          for (const [key, value] of Object.entries(newMessageFields)) {
            setClauses.push(`"${key}" = $${paramIndex}`);
            values.push(value);
            paramIndex++;
          }

          if (setClauses.length > 0) {
            await this.prisma.$executeRawUnsafe(
              `UPDATE bot_config SET ${setClauses.join(', ')} WHERE id = $${paramIndex}::uuid`,
              ...values,
              current.id,
            );
          }
        } catch (sqlError: any) {
          if (sqlError.code === '42703') {
            this.logger.warn(
              `[updateBotConfig] Algunas columnas de mensajes no existen en la base de datos. Ejecuta: npx prisma migrate dev && npx prisma generate`,
            );
          } else {
            this.logger.error(`[updateBotConfig] Error actualizando campos nuevos: ${sqlError.message}`);
          }
        }
      }

      // Re-fetch para obtener todos los campos (SAFE): usar Prisma para UUID lookups
      let finalConfig: any = updated;
      try {
        finalConfig = await this.prisma.botConfig.findUnique({
          where: { id: current.id },
        });
        if (!finalConfig) {
          this.logger.warn(`[updateBotConfig] Config not found after update, using updated object`);
          finalConfig = updated;
        }
      } catch (fetchError: any) {
        this.logger.warn(`[updateBotConfig] Error re-fetching config with Prisma: ${fetchError.message}`);
        // Fallback: fetch first row only (no WHERE, so no uuid/text issue)
        try {
          const result = await this.prisma.$queryRaw<any[]>(
            Prisma.sql`
              SELECT * FROM bot_config
              ORDER BY "updatedAt" DESC
              LIMIT 1
            `,
          );
          if (result && result.length > 0) {
            finalConfig = result[0];
          } else {
            finalConfig = updated;
          }
        } catch (fallbackError: any) {
          this.logger.warn(`[updateBotConfig] Fallback query also failed: ${fallbackError.message}`);
          // Usar el objeto updated que ya tenemos
          finalConfig = updated;
        }
      }

      return this.normalizeConfig(finalConfig);
    } catch (error: any) {
      this.logger.error(`[updateBotConfig] Error actualizando configuración: ${error.message}`);
      this.logger.error(`[updateBotConfig] Error stack: ${error.stack}`);
      throw error;
    }
  }

  // --------------------------
  // MAIN: generateResponse
  // --------------------------

  async generateResponse(conversationId: string, userMessage: string): Promise<string | null> {
    try {
      this.logger.debug(`[generateResponse] conversation=${conversationId} msg="${userMessage.substring(0, 80)}"`);

      const conversation = await this.prisma.conversation.findUnique({
        where: { id: conversationId },
        include: {
          user: true,
          assignedAgent: true,
          messages: { orderBy: { createdAt: 'desc' }, take: 10 },
        },
      });

      if (!conversation) return null;

      // ✅ Si ya está en humano o pedido pendiente, el bot no habla
      if (conversation.mode !== 'BOT' || conversation.tag === 'pedido_pendiente') return null;

      // ✅ FAQs primero
      const faqMatch = await this.findFAQMatch(userMessage);
      if (faqMatch) return faqMatch.answer;

      const config = await this.getBotConfig();
      const companyName = config.companyName || process.env.COMPANY_NAME || 'Nuestra empresa';

      // ✅ Welcome fijo con conteo real (no depende de “take:10”)
      const welcomeKeywords = /\b(hola|buenos días|buenas tardes|buenas noches|buen día|hi|hello|saludos)\b/i;
      const isWelcome = welcomeKeywords.test(userMessage);
      const userMsgCount = await this.prisma.message.count({
        where: { conversationId, sender: 'user' },
      });

      if (isWelcome && userMsgCount <= 1) {
        const welcomeMessage =
          config.welcomeMessage ||
          `¡Hola! 👋 Bienvenido a **${companyName}**.\n\n` +
            `Soy tu asistente virtual y estoy aquí para ayudarte con:\n` +
            `✅ Información sobre productos y sucursales.\n` +
            `✅ Cotizaciones y precios.\n` +
            `✅ Preparar tu pedido.\n\n` +
            `¿En qué puedo asistirte hoy? 😊`;
        return welcomeMessage.replace(/\$\{companyName\}/g, companyName);
      }

      // ✅ Flujo estricto: NO usar PAGO como “silencio”.
      //    El bot solo se calla cuando pasamos a HUMAN / tag pedido_pendiente.
      if (config.strictBotFlow) {
        const stage = await this.botStrictFlowService.getCurrentStage(conversationId);
        if (!stage) await this.botStrictFlowService.setStage(conversationId, BotStage.INFORMACION);
      }

      // Contexto
      const contextMessages = conversation.messages
        .reverse()
        .slice(-(config.contextMessages || 5))
        .map((m) => ({
          role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: m.content,
        }));

      // System prompt
      let systemPrompt = config.systemPrompt || '';
      if (!systemPrompt.includes('EMPRESA:')) {
        systemPrompt =
          `EMPRESA: ${companyName}\n` +
          `REGLA CRÍTICA: NUNCA inventes nombres de empresa, categorías o marcas. SOLO usa el nombre "${companyName}".\n\n` +
          systemPrompt;
      }

      // (Opcional) compact extras
      if (conversation.tag) systemPrompt += `\nTag:${conversation.tag}`;
      if (conversation.assignedAgent) systemPrompt += `\nAgent:${conversation.assignedAgent.name}`;
      if (conversation.user?.tags?.length) systemPrompt += `\nUserTags:[${conversation.user.tags.join('|')}]`;

      // Detectores básicos
      const productKeywords = /\b(quiero|necesito|pedir|comprar|dame|me interesa|producto)\b/i;
      const quantityKeywords = /^\d+$|\b(dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/i;
      const branchKeywords = /\b(oficina\s+je|sucursal|tienda|oficina)\b/i;

      const mentionsProduct = productKeywords.test(userMessage);
      const isQuantityOrBranch = quantityKeywords.test(userMessage) || branchKeywords.test(userMessage);

      const recentContextHasProducts =
        contextMessages.some((m) => m.role === 'user' && productKeywords.test(m.content)) ||
        contextMessages.some(
          (m) =>
            m.role === 'assistant' &&
            (m.content.includes('Resumen') ||
              m.content.toLowerCase().includes('producto') ||
              m.content.toLowerCase().includes('cotización')),
        );

      // Extract search terms (para búsquedas en cache)
      const extractSearchTerms = (message: string, context: any[]): string[] => {
        const stop = new Set([
          'el',
          'la',
          'los',
          'las',
          'de',
          'del',
          'en',
          'un',
          'una',
          'y',
          'o',
          'a',
          'que',
          'es',
          'son',
          'para',
          'con',
          'por',
          'quiero',
          'necesito',
          'dame',
          'me',
          'te',
          'le',
          'nos',
          'les',
          'se',
          'lo',
          'al',
        ]);
        const pushWords = (txt: string, out: string[]) => {
          for (const w of txt.toLowerCase().split(/\s+/)) {
            const cw = w.replace(/[.,!?;:()\[\]{}'"]/g, '');
            if (cw.length >= 2 && !stop.has(cw) && !/^\d+$/.test(cw)) out.push(cw);
          }
        };
        const terms: string[] = [];
        pushWords(message, terms);
        for (const m of context) if (m.role === 'user' && m.content) pushWords(m.content, terms);
        return [...new Set(terms)];
      };

      const searchTerms = extractSearchTerms(userMessage, contextMessages);
      const useDynamicContext =
        mentionsProduct ||
        branchKeywords.test(userMessage) ||
        (searchTerms.length > 0 && searchTerms.length <= 5);

      // Products TOON
      try {
        let products: any[] = [];
        if (useDynamicContext && searchTerms.length) {
          products = await this.botCacheService.searchProducts(searchTerms.join(' '), 30);
          if (products.length < 3) products = await this.botCacheService.getProducts();
        } else {
          products = await this.botCacheService.getProducts();
        }

        if (products.length) {
          const byCat: Record<string, any[]> = {};
          for (const p of products) {
            let cat = 'Sin categoría';
            if (p.category) {
              const path: string[] = [];
              let cur: any = p.category;
              while (cur) {
                path.unshift(cur.name);
                cur = cur.parent;
              }
              cat = path.join(' > ');
            }
            (byCat[cat] ||= []).push(p);
          }

          systemPrompt += '\nProducts:';
          for (const [cat, list] of Object.entries(byCat)) {
            const toon = list
              .map((p) => `name:${p.name} price:${Number(p.price).toFixed(2)} desc:${String(p.description || '').slice(0, 100)}`)
              .join('|');
            systemPrompt += `\n${cat}:[${toon}]`;
          }
          systemPrompt +=
            '\n⚠️ IMPORTANTE: SOLO usa productos listados en Products. NO inventes precios ni productos.';
        }
      } catch (e: any) {
        this.logger.warn(`[generateResponse] Error loading products: ${e?.message}`);
      }

      // Branches TOON
      try {
        let branches: any[] = [];
        if (
          useDynamicContext &&
          (branchKeywords.test(userMessage) ||
            searchTerms.some((t) => t.includes('oficina') || t.includes('sucursal') || t.includes('je')))
        ) {
          const q =
            searchTerms.filter((t) => t.includes('oficina') || t.includes('sucursal') || t.includes('je') || t.length > 3).join(' ') ||
            userMessage;
          branches = await this.botCacheService.searchBranches(q, true, 10);
          if (branches.length < 2) branches = await this.botCacheService.getBranches(true);
        } else {
          branches = await this.botCacheService.getBranches(true);
        }

        if (branches.length) {
          const toon = branches
            .map((b) => {
            const parts = [
              `name:${b.name}`,
              `addr:${b.address}`,
              b.phone ? `phone:${b.phone}` : '',
              `lat:${b.latitude}`,
              `lng:${b.longitude}`,
                b.openingHours ? `hours:${String(b.openingHours).replace(/\n/g, ' ')}` : '',
                b.description ? `desc:${String(b.description).slice(0, 80)}` : '',
              ].filter(Boolean);
              return parts.join(' ');
            })
            .join('|');

          systemPrompt += `\nBranches:[${toon}]`;
          systemPrompt += '\n⚠️ IMPORTANTE: SOLO usa sucursales listadas en Branches. NO inventes datos.';
          if (config.locationInstructions) systemPrompt += `\n${config.locationInstructions}`;
        }
      } catch (e: any) {
        this.logger.warn(`[generateResponse] Error loading branches: ${e?.message}`);
      }

      // Confirmación de carrito/pedido (más segura)
      const strictConfirm = /\b(confirmar( pedido| carrito)?|confirmo|confirmado|confirma mi pedido|proceder|acepto)\b/i;
      const softConfirmOnly = /^(ok|okay|listo|dale|perfecto|esta bien|está bien|sí|si)$/i;

      const stageNow = await this.botStrictFlowService.getCurrentStage(conversationId);
      const isWaitingConfirm =
        stageNow === BotStage.ESPERANDO_CONFIRMACION ||
        stageNow === BotStage.NOTA_VENTA; // por compatibilidad si aún no migraste

      const isConfirmingOrder =
        strictConfirm.test(userMessage) || (isWaitingConfirm && softConfirmOnly.test(userMessage.trim()));

      if (isConfirmingOrder) {
        return await this.handleOrderConfirmation(conversationId, conversation.userId, config);
      }

      // Functions
      const functions = config.prepareOrderInsteadOfCreate
        ? [
        {
          name: 'prepare_order',
              description:
                'OBLIGATORIA: úsala SIEMPRE que el usuario mencione productos para comprar o dé cantidad/sucursal para productos ya mencionados.',
          parameters: {
            type: 'object',
            properties: {
                  branchName: { type: 'string' },
              items: {
                type: 'array',
                items: {
                  type: 'object',
                      properties: { productName: { type: 'string' }, quantity: { type: 'number' } },
                  required: ['productName', 'quantity'],
                },
              },
                  notes: { type: 'string' },
            },
            required: ['items'],
          },
        },
          ]
        : [
        {
          name: 'create_order',
              description: 'Crea un pedido cuando el usuario confirme.',
          parameters: {
            type: 'object',
            properties: {
                  branchName: { type: 'string' },
              items: {
                type: 'array',
                items: {
                  type: 'object',
                      properties: { productName: { type: 'string' }, quantity: { type: 'number' } },
                  required: ['productName', 'quantity'],
                },
              },
                  notes: { type: 'string' },
            },
            required: ['branchName', 'items'],
          },
        },
      ];

      // Forzar function_call si aplica
      const shouldForceFunctionCall =
        !!config.prepareOrderInsteadOfCreate &&
        functions.length > 0 &&
        (mentionsProduct || (isQuantityOrBranch && recentContextHasProducts));
      
      if (shouldForceFunctionCall) {
        systemPrompt +=
          '\n\n⚠️ El usuario está comprando o completando datos (cantidad/sucursal). DEBES llamar prepare_order ahora.';
      }

      // AI call
      const modelToUse = config.model || 'deepseek-chat';

      const completion = await this.aiClientProvider.getClient().chat.completions.create({
          model: modelToUse,
        messages: [{ role: 'system', content: systemPrompt }, ...contextMessages, { role: 'user', content: userMessage }],
        temperature: config.temperature ?? 0.7,
        max_tokens: config.maxTokens ?? 500,
        functions: functions.length ? functions : undefined,
        function_call: shouldForceFunctionCall ? { name: 'prepare_order' } : functions.length ? 'auto' : undefined,
      });

      let response = completion.choices[0]?.message?.content?.trim() || null;
      const functionCall = completion.choices[0]?.message?.function_call;

      // Handle create_order
      if (functionCall?.name === 'create_order' && !config.prepareOrderInsteadOfCreate) {
        return await this.handleCreateOrderFromFunction(conversationId, conversation.user.id, functionCall.arguments, config);
      }

      // Handle prepare_order (cotización + carrito)
      if (functionCall?.name === 'prepare_order' && config.prepareOrderInsteadOfCreate) {
        return await this.handlePrepareOrderFromFunction(conversationId, conversation.userId, functionCall.arguments, config);
      }

      // Location instructions override (si pregunta ubicación sin link)
      const locationKeywordsPattern =
        config.locationKeywords ||
        'ubicación|sucursal|tienda|local|dónde|más cercan|más próxim|necesito.*sucursal|busco.*sucursal';
      const locationKeywordsRx = new RegExp(`(${locationKeywordsPattern})`, 'i');
      const isLocationQuery = locationKeywordsRx.test(userMessage);
      const googleMapsUrlPattern =
        /(https?:\/\/)?(www\.)?(maps\.(google\.com|app\.goo\.gl)|google\.com\/maps|goo\.gl\/maps)[^\s]*/gi;
      const mapsMatch = userMessage.match(googleMapsUrlPattern);

      if (isLocationQuery && !mapsMatch && config.showLocationInstructions) {
        response = config.locationInstructions?.trim()
          ? config.locationInstructions
          : config.locationDefaultMessage ||
            `Para mostrarte la **ubicación más cercana** a ti, comparte tu ubicación (Google Maps → punto azul → Compartir ubicación → pega el enlace aquí).`;
      }

      // Nearest branch when maps link
      if (mapsMatch?.length && response && config.findNearestBranchOnLocationShare) {
        try {
          const coords = await this.branchesService.extractCoordinatesFromGoogleMaps(mapsMatch[0]);
          if (coords) {
            const nearestBranch = await this.branchesService.findNearest(coords.latitude, coords.longitude);
            if (nearestBranch) {
              const km = nearestBranch.distance.toFixed(2);
              const nearestMsg = config.nearestBranchMessage || `\n\n📍 Sucursal más cercana a tu ubicación:\n\n`;
              response +=
                nearestMsg +
                `🏢 ${nearestBranch.name}\n` +
                `📍 ${nearestBranch.address}\n` +
                `📞 ${nearestBranch.phone || 'No disponible'}\n` +
                `📏 Distancia: ${km} km`;
              if (nearestBranch.openingHours) response += `\n\n🕐 Horarios:\n${nearestBranch.openingHours}`;
              if (nearestBranch.description) response += `\n\n${nearestBranch.description}`;
            }
          }
        } catch (e: any) {
          this.logger.warn(`[generateResponse] Error nearest branch: ${e?.message}`);
        }
      }

      return response;
    } catch (error: any) {
      this.logger.error(`[generateResponse] ERROR: ${error?.message}`);
      this.logger.error(error?.stack);
      try {
        const cfg = await this.getBotConfig();
        return cfg.generalErrorMessage || 'Lo siento, hubo un error al procesar tu mensaje. Por favor, intenta de nuevo.';
      } catch {
        return 'Lo siento, hubo un error al procesar tu mensaje. Por favor, intenta de nuevo.';
      }
    }
  }

  // --------------------------
  // Confirmation: pass to HUMAN + notify
  // --------------------------

  private async handleOrderConfirmation(conversationId: string, userId: string, config: any): Promise<string> {
    try {
      const allMessages = await this.prisma.message.findMany({
        where: { conversationId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      });

      const extractedOrder = config.extractOrderFromContext
        ? await this.extractOrderFromContext(allMessages.reverse())
        : null;

          await this.prisma.conversation.update({
            where: { id: conversationId },
        data: { mode: 'HUMAN', botStage: null, tag: 'pedido_pendiente' },
      });

          const updatedConversation = await this.prisma.conversation.findUnique({
            where: { id: conversationId },
            include: {
              user: true,
          assignedAgent: { select: { id: true, name: true, email: true, online: true } },
            },
          });

          if (updatedConversation) {
            this.websocketGateway.broadcastConversationUpdate(updatedConversation);
            this.websocketGateway.server.emit('order_confirmation_requested', {
          conversationId,
              userId: updatedConversation.userId,
              userName: updatedConversation.user?.name || 'Cliente',
              conversation: updatedConversation,
            });
          }

      try {
        if (userId) await this.crmService.updateContactPhase(userId, { crmPhase: CrmPhase.COTIZADO });
      } catch {}

      if (extractedOrder?.items?.length) {
        const itemsSummary = extractedOrder.items.map((i: any) => `${i.productName} x${i.quantity}`).join(', ');
        const msg =
          config.orderConfirmationRequestMessage ||
          `✅ ¡Perfecto! He recibido tu solicitud de pedido.\n\n📦 Productos: ${itemsSummary}\n` +
              (extractedOrder.branchName ? `🏢 Sucursal: ${extractedOrder.branchName}\n` : '') +
              `\nUn agente se pondrá en contacto contigo pronto para finalizar tu compra. 😊`;
        return msg;
      }

      return (
        config.orderConfirmationRequestMessage ||
        `✅ ¡Perfecto! He recibido tu solicitud.\n\nUn agente se pondrá en contacto contigo pronto para finalizar tu compra. 😊`
      );
    } catch (e: any) {
      this.logger.error(`[handleOrderConfirmation] ${e?.message}`);
      return config.orderConfirmationErrorMessage || '❌ Ocurrió un error al confirmar. Intenta nuevamente.';
    }
  }

  // --------------------------
  // Function handlers
  // --------------------------

  private async handleCreateOrderFromFunction(
    conversationId: string,
    userId: string,
    argsJson: string,
    config: any,
  ): Promise<string> {
    try {
      const args = JSON.parse(argsJson || '{}');
      const result = await this.handleCreateOrder(userId, args);

      if (!result.success) {
        return (config.orderErrorMessage || `❌ Error al crear el pedido: ${result.error}`).replace(/\$\{error\}/g, result.error || '');
      }

      // Luego de crear pedido, pasar a HUMAN
      await this.prisma.conversation.update({
        where: { id: conversationId },
        data: { mode: 'HUMAN', botStage: null, tag: 'pedido_pendiente' },
      });

      // Notificar agentes
      const updatedConversation = await this.prisma.conversation.findUnique({
        where: { id: conversationId },
        include: { user: true, assignedAgent: { select: { id: true, name: true, email: true, online: true } } },
      });
      if (updatedConversation) this.websocketGateway.broadcastConversationUpdate(updatedConversation);

      const successTemplate =
        config.orderSuccessMessage ||
        `✅ ¡Pedido creado exitosamente!\n\n📦 Pedido #${result.orderId!.substring(0, 8)}\n🏢 Sucursal: ${
          result.branchName
        }\n📋 Items:\n${result.itemsSummary}\n💰 Total: Bs.${result.total!.toFixed(2)}\n\nUn agente te contactará para finalizar. 😊`;

      return successTemplate
        .replace('${orderId}', result.orderId!.substring(0, 8))
        .replace('${branchName}', result.branchName || '')
        .replace('${itemsSummary}', result.itemsSummary || '')
        .replace('${total}', (result.total ?? 0).toFixed(2));
    } catch (e: any) {
      this.logger.error(`[handleCreateOrderFromFunction] ${e?.message}`);
      return config.orderPrepareErrorMessage || config.generalErrorMessage || '❌ Error al procesar el pedido.';
    }
  }

  private async handlePrepareOrderFromFunction(
    conversationId: string,
    userId: string,
    argsJson: string,
    config: any,
  ): Promise<string> {
    try {
      const args = JSON.parse(argsJson || '{}');
      const hasItems = Array.isArray(args.items) && args.items.length > 0;
      const hasBranch = typeof args.branchName === 'string' && args.branchName.trim().length > 0;

      if (!hasItems) return config.productsRequiredMessage || 'Por favor, indica los productos que deseas ordenar.';

      const allProducts = await this.botCacheService.getProducts();

      const cartItems: Array<{ productId: string; quantity: number; unitPrice: number }> = [];
      let total = 0;

      for (const item of args.items) {
        const name = String(item.productName || '').toLowerCase().trim();
        const qty = Number(item.quantity || 0);

        const product = allProducts.find((p) => {
          const pName = String(p.name).toLowerCase().trim();
          return pName === name || pName.includes(name) || name.includes(pName);
        });

        if (product && qty > 0) {
          cartItems.push({ productId: product.id, quantity: qty, unitPrice: Number(product.price) });
          total += Number(product.price) * qty;
        }
      }

      if (!cartItems.length) {
        return config.productsNotFoundMessage || '❌ No pude encontrar los productos mencionados. Verifica los nombres.';
      }

      // Si no hay sucursal: pedir sucursal (y setear etapa NOTA_VENTA)
      if (!hasBranch) {
        const branches = await this.branchesService.findAll(true);

        // Si solo hay 1 sucursal activa, asignar
        if (branches.length === 1) {
          args.branchName = branches[0].name;
          return await this.handlePrepareOrderFromFunction(conversationId, userId, JSON.stringify(args), config);
        }

        const branchList = branches
          .map((b, idx) => `${idx + 1}. **${b.name}** - ${b.address}${b.description ? ` (${b.description})` : ''}`)
          .join('\n');

        const itemsText = cartItems
          .map((ci, idx) => {
            const p = allProducts.find((x) => x.id === ci.productId);
            const lineTotal = ci.unitPrice * ci.quantity;
            return `${idx + 1}. **${p?.name || 'Producto'}** - ${ci.quantity} unidad (Bs. ${lineTotal.toFixed(2)})`;
          })
          .join('\n');

        // CRM -> INTERESADO (si venía en info)
        try {
          const currentUser = await this.prisma.user.findUnique({ where: { id: userId }, select: { crmPhase: true } });
          if (!currentUser?.crmPhase || currentUser.crmPhase === 'informacion') {
            await this.crmService.updateContactPhase(userId, { crmPhase: CrmPhase.INTERESADO });
          }
        } catch {}

        await this.botStrictFlowService.setStage(conversationId, BotStage.NOTA_VENTA);

        const tpl =
          config.orderSummaryWithoutBranchMessage ||
          `¡Perfecto! Te ayudo a preparar tu pedido.\n\n**Cotización:**\n${itemsText}\n\n**Total:** Bs. ${total.toFixed(
            2,
          )}\n\n📍 **¿En qué sucursal prefieres recoger tu pedido?**\n${branchList}`;

        return tpl
          .replace('${itemsList}', itemsText)
          .replace('${total}', total.toFixed(2))
          .replace('${branchList}', branchList);
      }

      // Con sucursal: validar y escribir carrito + setear etapa “esperando confirmación”
            const branches = await this.branchesService.findAll(true);
      const branch = branches.find((b) => {
        const bLow = b.name.toLowerCase();
        const aLow = String(args.branchName).toLowerCase();
        return bLow === aLow || bLow.includes(aLow) || aLow.includes(bLow) || (aLow.includes('je') && bLow.includes('je'));
      });

      if (!branch) {
        const list = branches.map((b, idx) => `${idx + 1}. ${b.name}`).join('\n');
        return (config.branchNotFoundMessage || `❌ No encontré la sucursal "${args.branchName}".\n\nSucursales:\n${list}`)
          .replace('${branchName}', args.branchName || '');
      }

      // ✅ Actualiza carrito (limpia e inserta)
      try {
        const currentCart = await this.prisma.cart.findUnique({ where: { conversationId }, include: { items: true } });
        if (currentCart?.items?.length) {
          await this.prisma.cartItem.deleteMany({ where: { cartId: currentCart.id } });
        }

        await this.cartsService.getOrCreateCart(conversationId);
        await this.cartsService.addToCart(
          conversationId,
          cartItems.map((i) => ({ productId: i.productId, quantity: i.quantity, unitPrice: i.unitPrice })),
        );

                  await this.cartsService.updateCart(conversationId, {
                    branchId: branch.id,
                    notes: args.notes || undefined,
                  });
      } catch (e: any) {
        this.logger.warn(`[prepare_order] cart update failed: ${e?.message}`);
      }

      // Métodos de pago (solo mostrar, NO silenciar bot por “PAGO”)
      const paymentMethods = await this.prisma.paymentMethod.findMany({
        where: { isActive: true },
        orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
      });

      const itemsSummaryText = cartItems
        .map((ci) => {
          const p = allProducts.find((x) => x.id === ci.productId);
          return `- **${p?.name || 'Producto'}:** ${ci.quantity} unidad (Bs. ${ci.unitPrice.toFixed(2)})`;
        })
        .join('\n');

      let paymentMethodsText = '';
      if (paymentMethods.length) {
        const qr = paymentMethods.filter((pm) => pm.type === 'QR');
        const bank = paymentMethods.filter((pm) => pm.type === 'BANK_ACCOUNT');

        paymentMethodsText += `\n\n**📝 Métodos de pago disponibles:**\n`;

        if (qr.length) {
          paymentMethodsText += (config.paymentMethodsQRTitle || '📱 QR Code:\n');
          qr.forEach((pm, idx) => {
            paymentMethodsText += `${idx + 1}. ${pm.name}${pm.description ? ` - ${pm.description}` : ''}\n`;
          });
        }

        if (bank.length) {
          paymentMethodsText += (config.paymentMethodsBankTitle || '\n🏦 Transferencia Bancaria:\n');
          bank.forEach((pm, idx) => {
            paymentMethodsText += `${idx + 1}. ${pm.name}${pm.bankName ? ` - ${pm.bankName}` : ''}\n`;
            if (pm.accountNumber) paymentMethodsText += `   Cuenta: ${pm.accountNumber}\n`;
            if (pm.cci) paymentMethodsText += `   CCI: ${pm.cci}\n`;
            if (pm.accountType) paymentMethodsText += `   Tipo: ${pm.accountType}\n`;
            if (pm.description) paymentMethodsText += `   ${pm.description}\n`;
          });
        }
          } else {
        paymentMethodsText += `\n\n${config.paymentMethodsNotFoundMessage || 'No hay métodos de pago disponibles en este momento.'}`;
      }

      // CRM -> COTIZADO
      try {
        await this.crmService.updateContactPhase(userId, { crmPhase: CrmPhase.COTIZADO });
      } catch {}

      // ✅ Etapa: esperando confirmación (no “PAGO” como silencio)
      await this.botStrictFlowService.setStage(conversationId, BotStage.ESPERANDO_CONFIRMACION);

      const tpl =
        config.orderSummaryWithBranchMessage ||
        `¡Excelente! Ya tengo todo.\n\n` +
          `**📋 Resumen de tu pedido:**\n${itemsSummaryText}\n` +
          `**Sucursal de recogida:** ${branch.name}${branch.address ? ` (${branch.address})` : ''}\n` +
          `**Total a pagar:** Bs. ${total.toFixed(2)}` +
          `${paymentMethodsText}\n\n` +
          `✅ Para confirmar tu pedido escribe: *"Confirmar"* o *"Confirmar pedido"*`;

      return tpl
        .replace('${itemsList}', itemsSummaryText)
        .replace('${branchName}', branch.name)
        .replace('${total}', total.toFixed(2))
        .replace('${paymentMethods}', paymentMethodsText);
    } catch (e: any) {
      this.logger.error(`[handlePrepareOrderFromFunction] ${e?.message}`);
      return config.orderPreparationErrorMessage || config.orderPrepareErrorMessage || config.generalErrorMessage || '❌ Error al preparar tu pedido.';
    }
  }

  // --------------------------
  // FAQ matching (igual que el tuyo, solo limpio)
  // --------------------------

  private async findFAQMatch(userMessage: string): Promise<{ question: string; answer: string } | null> {
    try {
      let faqs: any[] = [];
      try {
        faqs = await (this.prisma as any).fAQ.findMany({
          where: { isActive: true },
          orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
        });
      } catch (e: any) {
        if (e.code === 'P2001' || e.message?.includes('does not exist') || e.message?.includes('Unknown model')) {
          return null;
        }
        throw e;
      }

      if (!faqs.length) return null;

      const matched = await this.detectFAQWithAI(userMessage, faqs);
      return matched ? { question: matched.question, answer: matched.answer } : null;
    } catch (e: any) {
      this.logger.error(`[findFAQMatch] ${e?.message}`);
      return null;
    }
  }

  private async detectFAQWithAI(userMessage: string, faqs: any[]): Promise<{ question: string; answer: string } | null> {
    try {
      const hasApiKey = !!(process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY);
      if (!hasApiKey) return null;

      const faqList = faqs
        .map((faq, i) => {
          const kw = faq.keywords?.length ? `Palabras clave: ${faq.keywords.join(', ')}` : '';
          return `${i + 1}. Pregunta: "${faq.question}"${kw ? `\n   ${kw}` : ''}`;
        })
        .join('\n\n');

      const prompt = `FAQs:\n${faqList}\n\nMensaje: "${userMessage}"\n\nResponde SOLO con el número de la FAQ o 0.`;

      const completion = await this.aiClientProvider.getClient().chat.completions.create({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: 'Responde solo con un número (FAQ) o 0.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.2,
        max_tokens: 10,
      });

      const ai = completion.choices[0]?.message?.content?.trim() || '';
      const m = ai.match(/\d+/);
      if (!m) return null;

      const idx = parseInt(m[0], 10);
      if (idx >= 1 && idx <= faqs.length) return { question: faqs[idx - 1].question, answer: faqs[idx - 1].answer };
          return null;
    } catch {
      return null;
    }
  }

  // --------------------------
  // Order creation (igual que el tuyo)
  // --------------------------

  private async handleCreateOrder(
    userId: string,
    args: any,
  ): Promise<{ success: boolean; orderId?: string; branchName?: string; itemsSummary?: string; total?: number; error?: string }> {
    try {
      const branches = await this.branchesService.findAll(true);
      const branch = branches.find(
        (b) =>
          b.name.toLowerCase().includes(String(args.branchName || '').toLowerCase()) ||
          String(args.branchName || '').toLowerCase().includes(b.name.toLowerCase()),
      );

      if (!branch) {
        return { success: false, error: `No se encontró la sucursal "${args.branchName}".` };
      }

      const allProducts = await this.botCacheService.getProducts();

      const orderItems: Array<{ productId: string; quantity: number; unitPrice: number }> = [];
      for (const item of args.items || []) {
        const p = allProducts.find((x) => {
          const xName = x.name.toLowerCase();
          const n = String(item.productName || '').toLowerCase();
          return xName === n || xName.includes(n) || n.includes(xName);
        });
        if (!p) return { success: false, error: `No se encontró el producto "${item.productName}".` };

        orderItems.push({ productId: p.id, quantity: Number(item.quantity || 0), unitPrice: Number(p.price) });
      }

      if (!orderItems.length) return { success: false, error: 'No se especificaron productos.' };

      const order = await this.ordersService.create(
        { branchId: branch.id, userId, items: orderItems, notes: args.notes || undefined },
        undefined,
      );

      const itemsSummary = orderItems
        .map((it, i) => {
          const p = allProducts.find((x) => x.id === it.productId);
          return `${i + 1}. ${p?.name || 'Producto'} x${it.quantity}`;
        })
        .join('\n');

      return { success: true, orderId: order.id, branchName: branch.name, itemsSummary, total: order.total };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Error desconocido' };
    }
  }

  // --------------------------
  // Extract order from context (tu función completa está ok)
  // --------------------------

  private async extractOrderFromContext(messages: any[]): Promise<any | null> {
    try {
      this.logger.debug(`[extractOrderFromContext] Buscando información de pedido en ${messages.length} mensajes`);

      // Look for the most recent prepare_order function call result in assistant messages
      // We want the message that has BOTH products AND branch (the final summary)
      // Search from most recent to oldest to find the latest order summary
      for (let i = messages.length - 1; i >= 0; i--) {
        const msg = messages[i];

        // Check if this is an assistant message (bot response) that contains order summary
        if ((msg.sender === 'assistant' || msg.sender === 'bot') && msg.content) {
          this.logger.debug(`[extractOrderFromContext] Revisando mensaje ${i} del asistente: ${msg.content.substring(0, 150)}...`);

          // Look for order summary pattern: "Resumen de tu pedido" or "RESUMEN DEL PEDIDO" or "RESUMEN DE TU PEDIDO"
          // Also look for "Cotización preliminar" or "anoté X unidades" patterns
          const hasResumen = msg.content.includes('Resumen de tu pedido') || 
                            msg.content.includes('RESUMEN DEL PEDIDO') || 
                            msg.content.includes('RESUMEN DE TU PEDIDO') ||
                            msg.content.includes('📋 RESUMEN') ||
                            msg.content.includes('📋 RESUMEN DEL PEDIDO') ||
                            msg.content.includes('Cotización preliminar') ||
                            msg.content.includes('Cotización') ||
                            msg.content.match(/anot[ée]\s+\d+\s+unidades?/i) ||
                            msg.content.match(/registr[ea]do?\s+\d+\s+unidades?/i);
          
          if (hasResumen) {
            this.logger.debug(`[extractOrderFromContext] Mensaje contiene resumen de pedido`);

            // Extract branch name - multiple patterns
            let branchName = null;
            
            // Pattern 1: "Sucursal de recogida: Oficina JE (dirección)"
            let branchMatch = msg.content.match(/Sucursal de recogida:\s*([^(]+?)(?:\s*\(|$)/i);
            if (branchMatch) {
              branchName = branchMatch[1].trim();
            }
            
            // Pattern 2: "🏢 Sucursal: Oficina JE" or "Sucursal: Oficina JE"
            if (!branchName) {
              branchMatch = msg.content.match(/🏢\s*Sucursal:\s*([^\n]+)/i) || 
                           msg.content.match(/Sucursal:\s*([^\n]+)/i);
              if (branchMatch) {
                branchName = branchMatch[1].trim().replace(/\([^)]+\)/g, '').trim(); // Remove address in parentheses
              }
            }
            
            // Pattern 3: Look for branch name in the list format "**Oficina JE**" or "- **Oficina JE**"
            if (!branchName) {
              const branches = await this.branchesService.findAll(true);
              for (const branch of branches) {
                const branchNameLower = branch.name.toLowerCase();
                // Check if branch name appears in message
                if (msg.content.toLowerCase().includes(branchNameLower)) {
                  // Check if it's in a list format (not just mentioned)
                  const branchPattern = new RegExp(`(?:^|\\n|\\*\\*|-)\\s*\\*?\\*?${branch.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\*?\\*?`, 'i');
                  if (branchPattern.test(msg.content)) {
                    branchName = branch.name;
                    this.logger.debug(`[extractOrderFromContext] Sucursal encontrada en lista: "${branchName}"`);
                    break;
                  }
                }
              }
            }
            
            // Pattern 4: Extract from "¿En qué sucursal?" section - look for the branch mentioned after
            if (!branchName) {
              // Check if this message asks for branch and has a list of branches
              if (msg.content.includes('¿En qué sucursal') || msg.content.includes('sucursal deseas')) {
                const branches = await this.branchesService.findAll(true);
                // Look for the first branch mentioned in the list (usually the one the user wants)
                for (const branch of branches) {
                  const branchPattern = new RegExp(`\\*\\*${branch.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\*\\*`, 'i');
                  if (branchPattern.test(msg.content)) {
                    branchName = branch.name;
                    this.logger.debug(`[extractOrderFromContext] Sucursal encontrada en lista de opciones: "${branchName}"`);
                    break;
                  }
                }
              }
            }

            // Extract product information - multiple patterns
            const items = [];
            const allProducts = await this.botCacheService.getProducts();

            // Pattern 0: Format "- **ProductName:** X unidad (Bs. PRICE)" - NEW FORMAT FROM BOT
            // Example: "- **Green Powder:** 1 unidad (Bs. 170.00)"
            const newFormatMatches = msg.content.matchAll(/- \*\*([^:]+?):\*\*\s*(\d+)\s+unidad(?:es)?\s*\(Bs?\.?\s*([\d.]+)\)/gi);
            for (const match of newFormatMatches) {
              const productName = match[1].trim().replace(/\*\*/g, '');
              const quantity = parseInt(match[2].trim());
              const unitPrice = parseFloat(match[3].trim());

              const product = allProducts.find(
                (p) => {
                  const pName = p.name.toLowerCase().trim();
                  const searchName = productName.toLowerCase().trim();
                  return pName === searchName ||
                    pName.includes(searchName) ||
                    searchName.includes(pName);
                }
              );

              if (product) {
                this.logger.debug(`[extractOrderFromContext] Producto encontrado (formato nuevo con precio): ${product.name} x${quantity} (Bs. ${unitPrice})`);
                items.push({
                  productName: product.name,
                  quantity: quantity,
                  unitPrice: unitPrice,
                });
              }
            }

            // Pattern 0.5: Format "X. **ProductName** - Bs. PRICE" (cotización format)
            // Example: "1. **Green Powder** - Bs. 170.00"
            // Also format "• **ProductName:** X unidad (Bs. PRICE)"
            if (items.length === 0) {
              // Try numbered list format first
              const cotizacionMatches = msg.content.matchAll(/(\d+)\.\s*\*\*([^*]+?)\*\*\s*-\s*Bs?\.?\s*([\d.]+)/gi);
              for (const match of cotizacionMatches) {
                const productName = match[2].trim();
                const unitPrice = parseFloat(match[3].trim());
                // Quantity is usually 1 in this format, but check if mentioned
                let quantity = 1;
                const quantityInLine = match[0].match(/(\d+)\s+unidad/i);
                if (quantityInLine) {
                  quantity = parseInt(quantityInLine[1]);
                }

                const product = allProducts.find(
                  (p) => {
                    const pName = p.name.toLowerCase().trim();
                    const searchName = productName.toLowerCase().trim();
                    return pName === searchName ||
                      pName.includes(searchName) ||
                      searchName.includes(pName);
                  }
                );

                if (product) {
                  this.logger.debug(`[extractOrderFromContext] Producto encontrado (formato cotización): ${product.name} x${quantity} (Bs. ${unitPrice})`);
                  items.push({
                    productName: product.name,
                    quantity: quantity,
                    unitPrice: unitPrice,
                  });
                }
              }
              
              // Also try bullet format "• **ProductName:** X unidad (Bs. PRICE)"
              if (items.length === 0) {
                const bulletMatches = msg.content.matchAll(/[•\-\*]\s*\*\*([^:]+?):\*\*\s*(\d+)\s+unidad(?:es)?\s*\(Bs?\.?\s*([\d.]+)\)/gi);
                for (const match of bulletMatches) {
                  const productName = match[1].trim();
                  const quantity = parseInt(match[2].trim());
                  const unitPrice = parseFloat(match[3].trim());

                  const product = allProducts.find(
                    (p) => {
                      const pName = p.name.toLowerCase().trim();
                      const searchName = productName.toLowerCase().trim();
                      return pName === searchName ||
                        pName.includes(searchName) ||
                        searchName.includes(pName);
                    }
                  );

                  if (product) {
                    this.logger.debug(`[extractOrderFromContext] Producto encontrado (formato bullet): ${product.name} x${quantity} (Bs. ${unitPrice})`);
                    items.push({
                      productName: product.name,
                      quantity: quantity,
                      unitPrice: unitPrice,
                    });
                  }
                }
              }
            }

            // Pattern 1: Format with **Producto:** and **Cantidad:**
            // Example: "- **Producto:** Vinagre de Manzana\n- **Cantidad:** 1 unidad"
            if (items.length === 0) {
            const productMatch = msg.content.match(/- \*\*Producto:\*\*\s*([^\n]+)/i);
            const quantityMatch = msg.content.match(/- \*\*Cantidad:\*\*\s*(\d+)\s*unidad/i);
            const unitPriceMatch = msg.content.match(/- \*\*Precio unitario:\*\*\s*Bs?\s*([\d.]+)/i);

            if (productMatch && quantityMatch) {
              const productName = productMatch[1].trim().replace(/\*\*/g, '');
              const quantity = parseInt(quantityMatch[1].trim());
              const unitPrice = unitPriceMatch ? parseFloat(unitPriceMatch[1].trim()) : null;

              // Find matching product
              const product = allProducts.find(
                (p) => {
                  const pName = p.name.toLowerCase().trim();
                  const searchName = productName.toLowerCase().trim();
                  return pName === searchName ||
                    pName.includes(searchName) ||
                    searchName.includes(pName);
                }
              );

              if (product) {
                this.logger.debug(`[extractOrderFromContext] Producto encontrado (formato nuevo): ${product.name} x${quantity}`);
                items.push({
                  productName: product.name,
                  quantity: quantity,
                  unitPrice: unitPrice || product.price,
                });
                }
              }
            }

            // Pattern 2: Format "**Productos:** ProductName:Quantity" or "Productos: ProductName:Quantity"
            if (items.length === 0) {
              const productosPattern = msg.content.match(/\*\*Productos:\*\*\s*([^:\n]+):(\d+)/i) ||
                                     msg.content.match(/Productos:\s*([^:\n]+):(\d+)/i);
              if (productosPattern) {
                const productName = productosPattern[1].trim().replace(/\*\*/g, '').trim();
                const quantity = parseInt(productosPattern[2].trim());
                
                const product = allProducts.find(
                  (p) => {
                    const pName = p.name.toLowerCase().trim();
                    const searchName = productName.toLowerCase().trim();
                    return pName === searchName ||
                      pName.includes(searchName) ||
                      searchName.includes(pName);
                  }
                );
                
                if (product) {
                  this.logger.debug(`[extractOrderFromContext] Producto encontrado (formato 'Productos:'): ${product.name} x${quantity}`);
                  items.push({
                    productName: product.name,
                    quantity: quantity,
                    unitPrice: product.price,
                  });
                }
              }
            }

            // Pattern 3: Format "anoté X unidades de Y" or "X unidades de Y"
            if (items.length === 0) {
              const anotePattern = msg.content.match(/(?:anot[ée]|registr[ea]do?)\s+\*?\*?(\d+)\s+unidades?\s+de\s+\*?\*?([^*\n]+?)\*?\*?/i);
              if (anotePattern) {
                const quantity = parseInt(anotePattern[1].trim());
                const productName = anotePattern[2].trim().replace(/\*\*/g, '').trim();
                
                const product = allProducts.find(
                  (p) => {
                    const pName = p.name.toLowerCase().trim();
                    const searchName = productName.toLowerCase().trim();
                    return pName === searchName ||
                      pName.includes(searchName) ||
                      searchName.includes(pName);
                  }
                );
                
                if (product) {
                  this.logger.debug(`[extractOrderFromContext] Producto encontrado (formato 'anoté'): ${product.name} x${quantity}`);
                  items.push({
                    productName: product.name,
                    quantity: quantity,
                    unitPrice: product.price,
                  });
                }
              }
              
              // Also try pattern without "de": "X unidades Y"
              if (items.length === 0) {
                const unidadesPattern = msg.content.match(/(?:^|[\s*])(\d+)\s+unidades?\s+\*?\*?([^*\n]+?)\*?\*?/i);
                if (unidadesPattern) {
                  const quantity = parseInt(unidadesPattern[1].trim());
                  const productName = unidadesPattern[2].trim().replace(/\*\*/g, '').trim();
                  
                  const product = allProducts.find(
                    (p) => {
                      const pName = p.name.toLowerCase().trim();
                      const searchName = productName.toLowerCase().trim();
                      return pName === searchName ||
                        pName.includes(searchName) ||
                        searchName.includes(pName);
                    }
                  );
                  
                  if (product) {
                    this.logger.debug(`[extractOrderFromContext] Producto encontrado (formato 'unidades'): ${product.name} x${quantity}`);
                    items.push({
                      productName: product.name,
                      quantity: quantity,
                      unitPrice: product.price,
                    });
                  }
                }
              }
            }

            // Pattern 3: Format with "Producto xCantidad (Bs.Precio)" - existing format
            if (items.length === 0) {
              let itemsMatches = msg.content.match(/(?:^\d+\.\s*)?([^(]+?)\s*x(\d+)\s*\(Bs?\.[\d.]+\)/gm);
              
              if (!itemsMatches || itemsMatches.length === 0) {
                itemsMatches = msg.content.match(/([A-Za-zÁÉÍÓÚáéíóúÑñ][^x\n]*?)\s*x\s*(\d+)\s*\(Bs?\.[\d.]+\)/gi);
              }

              if (!itemsMatches || itemsMatches.length === 0) {
                itemsMatches = msg.content.match(/\d+\.\s*([^x\n]+?)\s*x\s*(\d+)/gm);
              }

              if (!itemsMatches || itemsMatches.length === 0) {
                itemsMatches = msg.content.match(/([A-Za-zÁÉÍÓÚáéíóúÑñ][^x\n]*?)\s*x\s*(\d+)/gi);
              }

              if (!itemsMatches || itemsMatches.length === 0) {
                itemsMatches = msg.content.match(/([^\n\d*]+?)\s*x\s*(\d+)/g);
              }

              if (itemsMatches && itemsMatches.length > 0) {
                this.logger.debug(`[extractOrderFromContext] Encontrados ${itemsMatches.length} items potenciales (formato antiguo)`);

                for (const itemMatch of itemsMatches) {
                  let productName = '';
                  let quantity = 0;

                  const pattern1 = itemMatch.match(/\d+\.\s*([^(]+?)\s*x(\d+)\s*\(/);
                  if (pattern1) {
                    productName = pattern1[1].trim();
                    quantity = parseInt(pattern1[2].trim());
                  } else {
                    const pattern2 = itemMatch.match(/([^x\n]+?)\s*x(\d+)/);
                    if (pattern2) {
                      productName = pattern2[1].trim().replace(/^\d+\.\s*/, '');
                      quantity = parseInt(pattern2[2].trim());
                    }
                  }

                  if (productName && quantity > 0) {
                    const product = allProducts.find(
                      (p) => {
                        const pName = p.name.toLowerCase().trim();
                        const searchName = productName.toLowerCase().trim();
                        return pName === searchName ||
                          pName.includes(searchName) ||
                          searchName.includes(pName);
                      }
                    );

                    if (product) {
                      this.logger.debug(`[extractOrderFromContext] Producto encontrado (formato antiguo): ${product.name} x${quantity}`);
                      items.push({
                        productName: product.name,
                        quantity: quantity,
                        unitPrice: product.price,
                      });
                    }
                  }
                }
              }
            }

            // If we have items, try to find branch from next/previous messages if not found in current
            if (items.length > 0 && !branchName) {
              // Check next message (which might be the user's response with branch)
              if (i < messages.length - 1) {
                const nextMsg = messages[i + 1];
                if (nextMsg && (nextMsg.sender === 'user' || nextMsg.sender === 'usuario')) {
                  const branches = await this.botCacheService.getBranches(true);
                  for (const branch of branches) {
                    const branchNameLower = branch.name.toLowerCase();
                    const nextMsgLower = nextMsg.content.toLowerCase();
                    if (nextMsgLower.includes(branchNameLower) || 
                        (nextMsgLower.includes('je') && branchNameLower.includes('je')) ||
                        (nextMsgLower.includes('oficina') && branchNameLower.includes('oficina'))) {
                      branchName = branch.name;
                      this.logger.debug(`[extractOrderFromContext] Sucursal encontrada en mensaje siguiente del usuario: "${branchName}"`);
                      break;
                    }
                  }
                }
              }
              
              // Check previous message (which might have the full summary)
              if (!branchName && i > 0) {
                const prevMsg = messages[i - 1];
                if (prevMsg && (prevMsg.sender === 'assistant' || prevMsg.sender === 'bot')) {
                  const branchMatch = prevMsg.content.match(/Sucursal de recogida:\s*([^(]+)/i) ||
                                     prevMsg.content.match(/🏢\s*Sucursal:\s*([^\n]+)/i) ||
                                     prevMsg.content.match(/Sucursal:\s*([^\n]+)/i);
                  if (branchMatch) {
                    branchName = branchMatch[1].trim().replace(/\([^)]+\)/g, '').trim();
                    this.logger.debug(`[extractOrderFromContext] Sucursal encontrada en mensaje anterior: "${branchName}"`);
                  }
                }
              }
            }

            // Return items if found, even if branchName is missing (it can be found later)
            if (items.length > 0) {
              this.logger.debug(`[extractOrderFromContext] ✅ Orden extraída exitosamente: branchName=${branchName || 'no encontrada'}, ${items.length} items`);
              return {
                branchName: branchName || null,
                items: items,
              };
            } else {
              this.logger.debug(`[extractOrderFromContext] ⚠️ Orden incompleta: branchName=${!!branchName}, items=${items.length}`);
            }
          }
        }
      }

      this.logger.debug(`[extractOrderFromContext] ❌ No se encontró información de pedido en el contexto`);
      return null;
    } catch (error) {
      this.logger.error(`[extractOrderFromContext] Error extracting order: ${error.message}`);
      this.logger.error(`[extractOrderFromContext] Error stack: ${error.stack}`);
      return null;
    }
  }

  /**
   * Classifies the intent of a user message into predefined categories
   */
  async classifyIntent(message: string): Promise<string> {
    try {
      this.logger.debug(`[classifyIntent] Clasificando mensaje: ${message.substring(0, 50)}...`);
      const config = await this.getBotConfig();
      const categories = config.classificationCategories || ['ventas', 'soporte', 'facturacion', 'otros'];
      this.logger.debug(`[classifyIntent] Categorías disponibles: ${categories.join(', ')}`);

      const modelToUse = config.model || 'deepseek-chat';
      this.logger.debug(`[classifyIntent] Usando modelo: ${modelToUse}`);

      let completion;
      try {
        this.logger.debug(`[classifyIntent] Haciendo llamada a API para clasificar...`);
        completion = await this.aiClientProvider.getClient().chat.completions.create({
          model: modelToUse,
          messages: [
            {
              role: 'system',
              content: `Classify message. Respond with one word from: ${categories.join('|')}`,
            },
            { role: 'user', content: message },
          ],
          temperature: 0.3,
          max_tokens: 10,
        });
        this.logger.debug(`[classifyIntent] Respuesta de clasificación recibida`);
      } catch (apiError: any) {
        this.logger.error(`[classifyIntent] Error en llamada a API:`, apiError);
        this.logger.error(`[classifyIntent] Error message: ${apiError?.message}`);
        this.logger.error(`[classifyIntent] Error code: ${apiError?.code}`);
        throw apiError;
      }

      const classification = completion.choices[0]?.message?.content?.trim().toLowerCase();
      this.logger.debug(`[classifyIntent] Clasificación raw: ${classification}`);
      const result = categories.find((cat) => classification?.includes(cat)) || categories[categories.length - 1] || 'otros';
      this.logger.debug(`[classifyIntent] Categoría final: ${result}`);
      return result;
    } catch (error: any) {
      this.logger.error(`[classifyIntent] ERROR al clasificar intención`);
      this.logger.error(`[classifyIntent] Error type: ${error?.constructor?.name || typeof error}`);
      this.logger.error(`[classifyIntent] Error message: ${error?.message || 'Sin mensaje'}`);
      this.logger.error(`[classifyIntent] Error stack: ${error?.stack || 'Sin stack trace'}`);
      console.error('Error classifying intent:', error);
      return 'otros';
    }
  }
}

