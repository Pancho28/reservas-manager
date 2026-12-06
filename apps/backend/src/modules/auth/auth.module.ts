import { Global, Module } from '@nestjs/common';
import { ContextHeaderGuard } from './guards/context-header.guard';
import { RolesGuard } from './guards/roles.guard';
import { RestaurantTenantGuard } from './guards/restaurant-tenant.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GatewayClientService } from '../../common/services/gateway-client.service';

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    GatewayClientService,
    ContextHeaderGuard,
    RolesGuard,
    RestaurantTenantGuard,
  ],
  exports: [
    AuthService,
    GatewayClientService,
    ContextHeaderGuard,
    RolesGuard,
    RestaurantTenantGuard,
  ],
})
export class AuthModule {}
