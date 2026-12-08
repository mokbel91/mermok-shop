import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { CommunicationsController } from './communications.controller';
import { CommunicationsService } from './communications.service';
import { MailImportService } from './mail-import.service';

/** Centralised customer communication (Polpo Admin) + optional IMAP import of the shop mailbox. */
@Module({
  imports: [OrdersModule],
  controllers: [CommunicationsController],
  providers: [CommunicationsService, MailImportService],
})
export class CommunicationsModule {}
