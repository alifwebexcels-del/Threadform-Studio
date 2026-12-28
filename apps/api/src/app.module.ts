import { Module } from '@nestjs/common';
import { OrderController } from './modules/orders/order-controller.js';
import { OrderService } from './modules/orders/order-service.js';
import { EmailDelivery } from './modules/notifications/email-delivery.js';

@Module({ controllers: [OrderController], providers: [OrderService, EmailDelivery] })
export class AppModule {}
