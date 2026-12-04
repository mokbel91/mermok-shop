import { Module } from '@nestjs/common';
import { AdminInquiriesController, InquiriesController } from './inquiries.controller';
import { NewsletterService } from './newsletter.service';

/** Contact inquiries, contract withdrawals (§356a BGB) and newsletter double opt-in. */
@Module({
  controllers: [InquiriesController, AdminInquiriesController],
  providers: [NewsletterService],
  exports: [NewsletterService],
})
export class InquiriesModule {}
