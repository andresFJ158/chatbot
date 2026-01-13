import { Module, forwardRef } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { InventoryModule } from '../inventory/inventory.module';
import { WebSocketModule } from '../websocket/websocket.module';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { AutomationsModule } from '../automations/automations.module';
import { CrmModule } from '../crm/crm.module';

@Module({
  imports: [
    PrismaModule,
    InventoryModule,
    WebSocketModule,
    CrmModule,
    forwardRef(() => WhatsAppModule),
    forwardRef(() => AutomationsModule),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}

