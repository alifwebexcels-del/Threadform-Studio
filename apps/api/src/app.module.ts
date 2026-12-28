import { Module } from '@nestjs/common';
import { OrderController } from './modules/orders/order-controller.js';
import { OrderService } from './modules/orders/order-service.js';

@Module({ controllers: [OrderController], providers: [OrderService] })
export class AppModule {}
