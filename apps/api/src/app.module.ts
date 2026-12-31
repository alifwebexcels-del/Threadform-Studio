import { Module } from '@nestjs/common';
import { OrderController } from './modules/orders/order-controller.js';
import { OrderService } from './modules/orders/order-service.js';
import { EmailDelivery } from './modules/notifications/email-delivery.js';
import { CatalogController } from './modules/catalog/catalog-controller.js';
import { CatalogService } from './modules/catalog/catalog-service.js';
import { ProductionService } from './modules/catalog/production-service.js';
import { ProfileController } from './modules/profiles/profile-controller.js';
import { ProfileService } from './modules/profiles/profile-service.js';
import { UserDirectoryController } from './modules/profiles/user-directory-controller.js';
import { UserDirectoryService } from './modules/profiles/user-directory-service.js';
import { StudioDesignController } from './modules/catalog/studio-design-controller.js';
import { StudioDesignService } from './modules/catalog/studio-design-service.js';

@Module({
  controllers: [OrderController, CatalogController, ProfileController, UserDirectoryController, StudioDesignController],
  providers: [OrderService, EmailDelivery, CatalogService, ProductionService, ProfileService, UserDirectoryService, StudioDesignService],
})
export class AppModule {}
