import { Module, forwardRef } from '@nestjs/common';
import { BotService } from './bot.service';
import { BotController } from './bot.controller';
import { BotStrictFlowService } from './bot-strict-flow.service';
import { AiClientProvider } from './ai-client.provider';
import { BotCacheService } from './bot-cache.service';
import { PrismaModule } from '../prisma/prisma.module';
import { BranchesModule } from '../branches/branches.module';
import { OrdersModule } from '../orders/orders.module';
import { CrmModule } from '../crm/crm.module';
import { CartsModule } from '../carts/carts.module';
import { WebSocketModule } from '../websocket/websocket.module';

@Module({
  imports: [
    PrismaModule,
    BranchesModule,
    CrmModule,
    CartsModule,
    WebSocketModule,
    forwardRef(() => OrdersModule),
  ],
  controllers: [BotController],
  providers: [AiClientProvider, BotCacheService, BotService, BotStrictFlowService],
  exports: [AiClientProvider, BotCacheService, BotService, BotStrictFlowService],
})
export class BotModule { }

