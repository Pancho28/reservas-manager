import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ICheckInReservationResponse,
  IFloorPlanLayoutResponse,
  IRestaurantZone,
  ITable,
  StaffRoleEnum,
  SystemRoleEnum,
  TableStatusEnum,
} from '@reservas/shared';
import { CurrentUser, IUserContext } from '../auth/decorators/current-user.decorator';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RestaurantTenantGuard } from '../auth/guards/restaurant-tenant.guard';
import {
  CheckInReservationDto,
  CreateTableDto,
  CreateZoneDto,
  FloorLayoutQueryDto,
  UpdateTableDto,
  UpdateTableStatusDto,
  UpdateZoneDto,
} from './dto/floor-management.dto';
import { FloorManagementService } from './floor-management.service';

const LAYOUT_READ_STAFF_ROLES: StaffRoleEnum[] = [
  StaffRoleEnum.HOSTESS,
  StaffRoleEnum.WAITER,
  StaffRoleEnum.RESTAURANT_ADMIN,
];

const OPERATIONAL_STAFF_ROLES: StaffRoleEnum[] = [
  StaffRoleEnum.HOSTESS,
  StaffRoleEnum.RESTAURANT_ADMIN,
];

const STRUCTURAL_STAFF_ROLES: StaffRoleEnum[] = [StaffRoleEnum.RESTAURANT_ADMIN];

function resolveFloorRestaurantId(
  user: IUserContext,
  allowedStaffRoles: StaffRoleEnum[],
  deniedMessage: string,
  targetRestaurantId?: string
): string {
  if (user?.role === SystemRoleEnum.SUPERADMIN) {
    const resolvedId = targetRestaurantId || user.restaurantId;
    if (!resolvedId) {
      throw new ForbiddenException('Se requiere especificar el restaurante a gestionar.');
    }
    return resolvedId;
  }

  const isAuthorizedStaff = Boolean(
    user?.staffRole && allowedStaffRoles.includes(user.staffRole)
  );
  if (!isAuthorizedStaff) {
    throw new ForbiddenException(deniedMessage);
  }
  if (!user.restaurantId) {
    throw new ForbiddenException('Contexto de restaurante requerido.');
  }
  if (targetRestaurantId && targetRestaurantId !== user.restaurantId) {
    throw new ForbiddenException('No puedes operar sobre otro restaurante.');
  }
  return user.restaurantId;
}

@Controller('floor-management')
@UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
export class FloorManagementController {
  constructor(private readonly floorManagementService: FloorManagementService) {}

  @Get('layout')
  async getLayout(
    @CurrentUser() user: IUserContext,
    @Query() query: FloorLayoutQueryDto
  ): Promise<IFloorPlanLayoutResponse> {
    const restaurantId = resolveFloorRestaurantId(
      user,
      LAYOUT_READ_STAFF_ROLES,
      'No tienes permisos para visualizar el plano de sala.',
      query.restaurantId
    );
    return this.floorManagementService.getFloorLayout(restaurantId, query);
  }

  @Patch('tables/:id/status')
  async updateTableStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTableStatusDto,
    @CurrentUser() user: IUserContext
  ): Promise<{ id: string; status: TableStatusEnum }> {
    const restaurantId = resolveFloorRestaurantId(
      user,
      OPERATIONAL_STAFF_ROLES,
      'No tienes permisos para cambiar el estado de las mesas.'
    );
    return this.floorManagementService.updateTableStatus(restaurantId, id, dto);
  }

  @Patch('reservations/:id/check-in')
  async checkInReservation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CheckInReservationDto,
    @CurrentUser() user: IUserContext
  ): Promise<ICheckInReservationResponse> {
    const restaurantId = resolveFloorRestaurantId(
      user,
      OPERATIONAL_STAFF_ROLES,
      'No tienes permisos para registrar check-in de reservas.'
    );
    return this.floorManagementService.checkInReservation(restaurantId, id, dto);
  }

  @Post('zones')
  async createZone(
    @Body() dto: CreateZoneDto,
    @CurrentUser() user: IUserContext,
    @Query('restaurantId') targetRestaurantId?: string
  ): Promise<IRestaurantZone> {
    const restaurantId = resolveFloorRestaurantId(
      user,
      STRUCTURAL_STAFF_ROLES,
      'Solo un administrador del restaurante puede crear zonas.',
      targetRestaurantId
    );
    return this.floorManagementService.createZone(restaurantId, dto);
  }

  @Patch('zones/:id')
  async updateZone(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateZoneDto,
    @CurrentUser() user: IUserContext,
    @Query('restaurantId') targetRestaurantId?: string
  ): Promise<IRestaurantZone> {
    const restaurantId = resolveFloorRestaurantId(
      user,
      STRUCTURAL_STAFF_ROLES,
      'Solo un administrador del restaurante puede editar zonas.',
      targetRestaurantId
    );
    return this.floorManagementService.updateZone(restaurantId, id, dto);
  }

  @Delete('zones/:id')
  async deleteZone(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IUserContext,
    @Query('restaurantId') targetRestaurantId?: string
  ): Promise<{ deleted: true }> {
    const restaurantId = resolveFloorRestaurantId(
      user,
      STRUCTURAL_STAFF_ROLES,
      'Solo un administrador del restaurante puede eliminar zonas.',
      targetRestaurantId
    );
    return this.floorManagementService.deleteZone(restaurantId, id);
  }

  @Post('tables')
  async createTable(
    @Body() dto: CreateTableDto,
    @CurrentUser() user: IUserContext,
    @Query('restaurantId') targetRestaurantId?: string
  ): Promise<ITable> {
    const restaurantId = resolveFloorRestaurantId(
      user,
      STRUCTURAL_STAFF_ROLES,
      'Solo un administrador del restaurante puede crear mesas.',
      targetRestaurantId
    );
    return this.floorManagementService.createTable(restaurantId, dto);
  }

  @Patch('tables/:id')
  async updateTable(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTableDto,
    @CurrentUser() user: IUserContext,
    @Query('restaurantId') targetRestaurantId?: string
  ): Promise<ITable> {
    const restaurantId = resolveFloorRestaurantId(
      user,
      STRUCTURAL_STAFF_ROLES,
      'Solo un administrador del restaurante puede modificar mesas.',
      targetRestaurantId
    );
    return this.floorManagementService.updateTable(restaurantId, id, dto);
  }
}
