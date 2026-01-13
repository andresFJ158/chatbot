import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';

export type AiProvider = 'DeepSeek' | 'OpenAI' | 'None';

@Injectable()
export class AiClientProvider {
  private readonly logger = new Logger(AiClientProvider.name);
  private client: OpenAI | null = null;
  private provider: AiProvider = 'None';

  constructor() {
    this.initializeClient();
  }

  private initializeClient() {
    const deepseekKey = process.env.DEEPSEEK_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;
    const apiKey = deepseekKey || openaiKey;
    this.provider = deepseekKey ? 'DeepSeek' : openaiKey ? 'OpenAI' : 'None';

    this.logger.debug(`[AiClientProvider] Inicializando cliente de IA...`);
    this.logger.debug(`[AiClientProvider] API Key presente: ${!!apiKey}`);
    this.logger.debug(`[AiClientProvider] Proveedor: ${this.provider}`);

    if (!apiKey) {
      this.logger.error(`[AiClientProvider] ADVERTENCIA: No se encontró DEEPSEEK_API_KEY ni OPENAI_API_KEY en variables de entorno`);
      this.logger.error(`[AiClientProvider] Por favor, configura DEEPSEEK_API_KEY o OPENAI_API_KEY en el archivo .env del backend`);
      return;
    }

    const clientConfig: any = {
      apiKey: apiKey,
    };

    // Solo establecer baseURL para DeepSeek
    if (deepseekKey) {
      clientConfig.baseURL = 'https://api.deepseek.com';
    }

    this.client = new OpenAI(clientConfig);
    this.logger.debug(`[AiClientProvider] Cliente de IA inicializado con proveedor: ${this.provider}`);
  }

  getClient(): OpenAI {
    if (!this.client) {
      throw new Error('Cliente de IA no inicializado. Por favor, configura DEEPSEEK_API_KEY o OPENAI_API_KEY.');
    }
    return this.client;
  }

  getProvider(): AiProvider {
    return this.provider;
  }

  hasApiKey(): boolean {
    return !!process.env.DEEPSEEK_API_KEY || !!process.env.OPENAI_API_KEY;
  }
}

