import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { RestaurantsService } from './restaurants.service';
import {
  RestaurantsController,
  MarketplaceRestaurantsController,
} from './restaurants.controller';
import { CitiesAdminController } from './cities-admin.controller';

@Module({
  imports: [PrismaModule],
  controllers: [
    RestaurantsController,
    MarketplaceRestaurantsController,
    CitiesAdminController,
  ],
  providers: [RestaurantsService],
  exports: [RestaurantsService],
})
export class RestaurantsModule {}
