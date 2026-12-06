import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RestaurantTenantGuard } from '../auth/guards/restaurant-tenant.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser, IUserContext } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { SyncUserDto } from './dto/sync-user.dto';
import { CreateStaffDto } from './dto/create-staff.dto';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { GetUsersQueryDto } from './dto/get-users-query.dto';
import {
  IUserProfile,
  IUserSyncResponse,
  IUserListItem,
  IStaffActionResponse,
  SystemRoleEnum,
  StaffRoleEnum,
} from '@reservas/shared';

@Controller('users')
@UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getMe(@CurrentUser('userId') userId: string): Promise<IUserProfile> {
    return this.usersService.getMe(userId);
  }

  @Post('sync')
  async syncUser(
    @CurrentUser() userContext: IUserContext,
    @Body() dto: SyncUserDto
  ): Promise<IUserSyncResponse> {
    return this.usersService.syncUser(userContext.userId, dto, userContext.role);
  }

  /**
   * Listado adaptativo de usuarios por rol (SUPERADMIN o RESTAURANT_ADMIN).
   * Aplica exclusión automática de sí mismo para el Superadmin.
   */
  @Get()
  async getUsers(
    @CurrentUser() userContext: IUserContext,
    @Query() query: GetUsersQueryDto
  ): Promise<IUserListItem[]> {
    return this.usersService.getUsers(
      userContext.userId,
      userContext.role,
      userContext.staffRole,
      userContext.restaurantId,
      query
    );
  }

  /**
   * Creación de personal por parte de un Administrador de Restaurante para su propio local.
   */
  @Post('staff')
  @HttpCode(HttpStatus.CREATED)
  async createStaff(
    @CurrentUser() userContext: IUserContext,
    @Body() dto: CreateStaffDto
  ): Promise<IStaffActionResponse> {
    const isRestaurantAdmin = userContext.staffRole === StaffRoleEnum.RESTAURANT_ADMIN;

    if (!isRestaurantAdmin && userContext.role !== SystemRoleEnum.SUPERADMIN) {
      throw new ForbiddenException('Solo un Administrador de Restaurante o Superadmin puede crear staff.');
    }

    const restaurantId = userContext.restaurantId;
    if (!restaurantId) {
      throw new ForbiddenException('Contexto de restaurante requerido para registrar personal.');
    }

    return this.usersService.createStaff(restaurantId, dto);
  }

  /**
   * Creación de administradores locales o personal por parte del Superadmin.
   */
  @Post('admin')
  @UseGuards(RolesGuard)
  @Roles(SystemRoleEnum.SUPERADMIN)
  @HttpCode(HttpStatus.CREATED)
  async createAdminUser(
    @CurrentUser('userId') userId: string,
    @Body() dto: CreateAdminUserDto
  ): Promise<IStaffActionResponse> {
    return this.usersService.createAdminUser(userId, dto);
  }

  /**
   * Activación o desactivación de un usuario / empleado.
   */
  @Patch(':id/status')
  async updateUserStatus(
    @Param('id') targetUserId: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() userContext: IUserContext
  ): Promise<{ id: string; isActive: boolean; message: string }> {
    return this.usersService.updateUserStatus(
      targetUserId,
      dto.isActive,
      userContext.userId,
      userContext.role,
      userContext.staffRole,
      userContext.restaurantId
    );
  }
}
