import { Module } from '@nestjs/common';
import { CartController } from '../cart/cart.controller';
import { CartService } from '../cart/cart.service';
import { PricingService } from '../cart/pricing.service';
import { InquiriesModule } from '../inquiries/inquiries.module';
import { AdminOrdersController } from './admin-orders.controller';
import { OrderMessagesController } from './order-messages.controller';
import { OrderTrackingController } from './order-tracking.controller';
import { OrdersService } from './orders.service';

/** Cart, checkout and the order-request workflow. */
@Module({
  imports: [InquiriesModule],
  controllers: [CartController, AdminOrdersController, OrderMessagesController, OrderTrackingController],
  providers: [CartService, PricingService, OrdersService],
  exports: [OrdersService, CartService],
})
export class OrdersModule {}
