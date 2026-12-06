import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  IOperatingHoursConfigResponse,
  IRestaurantAvailabilityResponse,
  StaffRoleEnum,
  SystemRoleEnum,
} from '@reservas/shared';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RestaurantTenantGuard } from '../auth/guards/restaurant-tenant.guard';
import { CurrentUser, IUserContext } from '../auth/decorators/current-user.decorator';
import { AvailabilityQueryDto, UpsertOperatingHoursDto } from './dto/pacing-engine.dto';
import { PacingEngineService } from './pacing-engine.service';

function assertPacingWriteAccess(user: IUserContext, targetRestaurantId?: string): string {
  if (user?.role === SystemRoleEnum.SUPERADMIN) {
    const resolvedId = targetRestaurantId || user.restaurantId;
    if (!resolvedId) {
      throw new ForbiddenException('Se requiere especificar el restaurante a configurar.');
    }
    return resolvedId;
  }

  if (user?.staffRole !== StaffRoleEnum.RESTAURANT_ADMIN) {
    throw new ForbiddenException('No tienes permisos para configurar horarios ni pacing.');
  }

  if (!user.restaurantId) {
    throw new ForbiddenException('Contexto de restaurante requerido.');
  }

  if (targetRestaurantId && targetRestaurantId !== user.restaurantId) {
    throw new ForbiddenException('No puedes modificar horarios de otro restaurante.');
  }

  return user.restaurantId;
}

@Controller()
export class PacingEngineController {
  constructor(private readonly pacingEngineService: PacingEngineService) {}

  @Get('marketplace/restaurants/:slug/availability')
  async getAvailability(
    @Param('slug') slug: string,
    @Query() query: AvailabilityQueryDto
  ): Promise<IRestaurantAvailabilityResponse> {
    return this.pacingEngineService.getRestaurantAvailability(slug, query);
  }

  @Get('restaurants/me/operating-hours')
  @UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
  async getMyOperatingHours(
    @CurrentUser() user: IUserContext
  ): Promise<IOperatingHoursConfigResponse> {
    return this.pacingEngineService.getOperatingHoursConfig(assertPacingWriteAccess(user));
  }

  @Put('restaurants/me/operating-hours')
  @UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
  async replaceMyOperatingHours(
    @CurrentUser() user: IUserContext,
    @Body() dto: UpsertOperatingHoursDto
  ): Promise<IOperatingHoursConfigResponse> {
    return this.pacingEngineService.replaceOperatingHoursConfig(
      assertPacingWriteAccess(user),
      dto
    );
  }

  @Get('restaurants/:id/operating-hours')
  @UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
  async getRestaurantOperatingHours(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IUserContext
  ): Promise<IOperatingHoursConfigResponse> {
    return this.pacingEngineService.getOperatingHoursConfig(assertPacingWriteAccess(user, id));
  }

  @Put('restaurants/:id/operating-hours')
  @UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
  async replaceRestaurantOperatingHours(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IUserContext,
    @Body() dto: UpsertOperatingHoursDto
  ): Promise<IOperatingHoursConfigResponse> {
    return this.pacingEngineService.replaceOperatingHoursConfig(
      assertPacingWriteAccess(user, id),
      dto
    );
  }
}
