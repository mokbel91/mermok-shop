import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { OrdersModule } from '../orders/orders.module';
import { AdminCustomersController, MeController } from './customers.controller';

@Module({
  imports: [OrdersModule, CatalogModule],
  controllers: [MeController, AdminCustomersController],
})
export class CustomersModule {}
