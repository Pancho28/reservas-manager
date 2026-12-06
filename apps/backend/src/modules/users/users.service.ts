import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { GatewayClientService } from '../../common/services/gateway-client.service';
import { EmailAlreadyExistsException } from '../../common/exceptions/email-already-exists.exception';
import {
  IUserProfile,
  IUserSyncResponse,
  IUserListItem,
  IStaffActionResponse,
  SystemRoleEnum,
  StaffRoleEnum,
} from '@reservas/shared';
import { SyncUserDto } from './dto/sync-user.dto';
import { CreateStaffDto } from './dto/create-staff.dto';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { GetUsersQueryDto } from './dto/get-users-query.dto';
import { Prisma } from '@prisma/client';

type UserWithAssignments = Prisma.UserGetPayload<{
  include: { staffAssignments: { include: { restaurant: { select: { id: true; name: true } } } } };
}>;

function buildUsersWhereClause(
  currentUserId: string,
  isSuperadmin: boolean,
  isRestaurantAdmin: boolean,
  callerRestaurantId?: string,
  query?: GetUsersQueryDto
): Prisma.UserWhereInput {
  const whereClause: Prisma.UserWhereInput = {
    id: { not: currentUserId },
  };

  if (query?.search?.trim()) {
    const term = query.search.trim();
    whereClause.OR = [
      { fullName: { contains: term, mode: 'insensitive' } },
      { email: { contains: term, mode: 'insensitive' } },
      { phone: { contains: term, mode: 'insensitive' } },
    ];
  }

  if (isRestaurantAdmin) {
    const targetRestaurantId = callerRestaurantId || query?.restaurantId;
    if (!targetRestaurantId) {
      throw new ForbiddenException('Contexto de restaurante requerido para Restaurant Admin.');
    }
    whereClause.staffAssignments = {
      some: {
        restaurantId: targetRestaurantId,
        ...(query?.role ? { staffRole: query.role as StaffRoleEnum } : {}),
      },
    };
    return whereClause;
  }

  if (isSuperadmin) {
    if (query?.restaurantId) {
      whereClause.staffAssignments = { some: { restaurantId: query.restaurantId } };
    }
    if (query?.role === SystemRoleEnum.CUSTOMER) {
      whereClause.systemRole = SystemRoleEnum.CUSTOMER;
    } else if (query?.role) {
      whereClause.staffAssignments = {
        some: {
          ...(query.restaurantId ? { restaurantId: query.restaurantId } : {}),
          staffRole: query.role as StaffRoleEnum,
        },
      };
    }
  }

  return whereClause;
}

function mapUserToListItem(
  user: UserWithAssignments,
  isRestaurantAdmin: boolean,
  callerRestaurantId?: string,
  filterRestaurantId?: string
): IUserListItem {
  const assignment = isRestaurantAdmin
    ? user.staffAssignments.find((a) => a.restaurantId === callerRestaurantId)
    : filterRestaurantId
      ? user.staffAssignments.find((a) => a.restaurantId === filterRestaurantId)
      : user.staffAssignments[0];

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    systemRole: user.systemRole as SystemRoleEnum,
    staffRole: (assignment?.staffRole as StaffRoleEnum) || null,
    restaurantId: assignment?.restaurantId || null,
    restaurantName: assignment?.restaurant?.name || null,
    isActive: assignment ? Boolean(user.isActive && assignment.isActive) : user.isActive,
    createdAt: user.createdAt.toISOString(),
  };
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gatewayClient: GatewayClientService
  ) { }

  private async ensureEmailIsAvailable(normalizedEmail: string): Promise<void> {
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new EmailAlreadyExistsException();
    }
  }

  private async syncWithGatewayAndCompensate(
    userId: string,
    email: string,
    password: string,
    fullName: string,
    contextDescription: string
  ): Promise<void> {
    try {
      await this.gatewayClient.registerUser({
        id: userId,
        email,
        password,
        fullName,
        role: 'user',
      });
    } catch (gatewayErr) {
      this.logger.error(`Fallo en Gateway al ${contextDescription}. Compensando usuario '${userId}'`);
      await this.prisma.user.delete({ where: { id: userId } }).catch((err) => {
        this.logger.error(`Error en compensación: ${err.message}`);
      });
      throw gatewayErr;
    }
  }

  private async applyStatusUpdate(
    targetUser: Prisma.UserGetPayload<{ include: { staffAssignments: true } }>,
    isActive: boolean,
    isRestaurantAdmin: boolean,
    callerRestaurantId?: string
  ): Promise<void> {
    if (isRestaurantAdmin) {
      const assignment = targetUser.staffAssignments.find((a) => a.restaurantId === callerRestaurantId);
      if (!assignment) {
        throw new ForbiddenException('No tiene permisos para modificar un empleado de otro restaurante.');
      }
      await this.prisma.$transaction(async (tx) => {
        await tx.restaurantStaff.update({
          where: { id: assignment.id },
          data: { isActive },
        });
        await tx.user.update({
          where: { id: targetUser.id },
          data: { isActive },
        });
      });
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUser.id },
        data: { isActive },
      });

      if (targetUser.staffAssignments.length > 0) {
        await tx.restaurantStaff.updateMany({
          where: { userId: targetUser.id },
          data: { isActive },
        });
      }
    });
  }

  async getMe(userId: string): Promise<IUserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        staffAssignments: {
          where: { isActive: true },
          include: {
            restaurant: {
              select: { name: true },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`Perfil de usuario '${userId}' no encontrado en ReservasManager`);
    }

    const isInactiveStaff =
      user.systemRole === SystemRoleEnum.STAFF && user.staffAssignments.length === 0;
    if (!user.isActive || isInactiveStaff) {
      throw new ForbiddenException('Tu cuenta se encuentra inactiva. Contacta al administrador.');
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      systemRole: user.systemRole as SystemRoleEnum,
      isActive: user.isActive,
      staffAssignments: user.staffAssignments.map((assignment) => ({
        id: assignment.id,
        restaurantId: assignment.restaurantId,
        restaurantName: assignment.restaurant?.name,
        staffRole: assignment.staffRole as StaffRoleEnum,
        isActive: assignment.isActive,
      })),
      createdAt: user.createdAt.toISOString(),
    };
  }

  async syncUser(
    userId: string,
    dto: SyncUserDto,
    systemRole?: SystemRoleEnum
  ): Promise<IUserSyncResponse> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { id: userId },
        create: {
          id: userId,
          email: dto.email.trim().toLowerCase(),
          fullName: dto.fullName.trim(),
          phone: dto.phone?.trim() || null,
          systemRole: systemRole || SystemRoleEnum.CUSTOMER,
        },
        update: {
          email: dto.email.trim().toLowerCase(),
          fullName: dto.fullName.trim(),
          phone: dto.phone !== undefined ? dto.phone?.trim() || null : undefined,
          ...(systemRole === SystemRoleEnum.SUPERADMIN ? { systemRole: SystemRoleEnum.SUPERADMIN } : {}),
        },
      });

      const claimResult = await tx.guest.updateMany({
        where: {
          email: dto.email.trim().toLowerCase(),
          userId: null,
        },
        data: {
          userId: user.id,
        },
      });

      return {
        id: user.id,
        email: user.email,
        claimedGuestsCount: claimResult.count,
        syncedAt: new Date().toISOString(),
      };
    });
  }

  /**
   * Listado de usuarios unificado y adaptativo por rol.
   * Regla de Negocio: Si quien consulta es SUPERADMIN, se auto-excluye de la lista.
   * Si quien consulta es RESTAURANT_ADMIN, solo ve el personal asignado a su local.
   */
  async getUsers(
    currentUserId: string,
    callerSystemRole: string,
    callerStaffRole?: string,
    callerRestaurantId?: string,
    query?: GetUsersQueryDto
  ): Promise<IUserListItem[]> {
    const isSuperadmin = callerSystemRole === SystemRoleEnum.SUPERADMIN;
    const isRestaurantAdmin = callerStaffRole === StaffRoleEnum.RESTAURANT_ADMIN;

    if (!isSuperadmin && !isRestaurantAdmin) {
      throw new ForbiddenException('No cuenta con privilegios administrativos para consultar usuarios.');
    }

    const whereClause = buildUsersWhereClause(
      currentUserId,
      isSuperadmin,
      isRestaurantAdmin,
      callerRestaurantId,
      query
    );

    const users = await this.prisma.user.findMany({
      where: whereClause,
      include: {
        staffAssignments: {
          include: {
            restaurant: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return users.map((u) =>
      mapUserToListItem(u, isRestaurantAdmin, callerRestaurantId, query?.restaurantId)
    );
  }

  /**
   * Creación de personal por parte de un RESTAURANT_ADMIN.
   * Restricción: Solo puede crear HOSTESS, WAITER o CASHIER para su propio restaurante.
   */
  async createStaff(
    callerRestaurantId: string,
    dto: CreateStaffDto
  ): Promise<IStaffActionResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    if (
      (dto.staffRole as string) === StaffRoleEnum.RESTAURANT_ADMIN ||
      (dto.staffRole as string) === SystemRoleEnum.SUPERADMIN
    ) {
      throw new ForbiddenException('Un administrador de restaurante no puede crear otros administradores ni superadministradores.');
    }

    await this.ensureEmailIsAvailable(normalizedEmail);

    const userId = randomUUID();
    const createdUser = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          id: userId,
          email: normalizedEmail,
          fullName: dto.fullName.trim(),
          phone: dto.phone?.trim() || null,
          systemRole: SystemRoleEnum.STAFF,
        },
      });

      await tx.restaurantStaff.create({
        data: {
          restaurantId: callerRestaurantId,
          userId: user.id,
          staffRole: dto.staffRole,
          isActive: true,
        },
      });

      return user;
    });

    await this.syncWithGatewayAndCompensate(userId, normalizedEmail, dto.tempPassword, dto.fullName.trim(), 'crear staff');

    return {
      id: createdUser.id,
      userId: createdUser.id,
      email: createdUser.email,
      fullName: createdUser.fullName,
      staffRole: dto.staffRole,
      restaurantId: callerRestaurantId,
      isActive: true,
      message: 'Miembro del personal creado exitosamente.',
    };
  }

  /**
   * Creación de usuarios y personal por parte del SUPERADMIN.
   * Puede asignar cualquier rol de local y cualquier restaurante, excluyendo SUPERADMIN.
   */
  async createAdminUser(
    currentUserId: string,
    dto: CreateAdminUserDto
  ): Promise<IStaffActionResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    if (dto.targetRole === SystemRoleEnum.SUPERADMIN) {
      throw new ForbiddenException('Queda estrictamente prohibida la creación de Superadministradores por API.');
    }

    await this.ensureEmailIsAvailable(normalizedEmail);

    const isCustomer = dto.targetRole === SystemRoleEnum.CUSTOMER;
    if (!isCustomer && !dto.restaurantId) {
      throw new ForbiddenException('Se requiere especificar el restaurante para roles de personal o administración local.');
    }

    if (dto.restaurantId) {
      const restaurant = await this.prisma.restaurant.findUnique({ where: { id: dto.restaurantId } });
      if (!restaurant) throw new NotFoundException(`El restaurante '${dto.restaurantId}' no existe.`);
    }

    const userId = randomUUID();
    const createdUser = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          id: userId,
          email: normalizedEmail,
          fullName: dto.fullName.trim(),
          phone: dto.phone?.trim() || null,
          systemRole: isCustomer ? SystemRoleEnum.CUSTOMER : SystemRoleEnum.STAFF,
        },
      });

      if (!isCustomer && dto.restaurantId) {
        await tx.restaurantStaff.create({
          data: {
            restaurantId: dto.restaurantId,
            userId: user.id,
            staffRole: dto.targetRole as StaffRoleEnum,
            isActive: true,
          },
        });
      }

      return user;
    });

    await this.syncWithGatewayAndCompensate(userId, normalizedEmail, dto.tempPassword, dto.fullName.trim(), 'crear usuario por Superadmin');

    return {
      id: createdUser.id,
      userId: createdUser.id,
      email: createdUser.email,
      fullName: createdUser.fullName,
      staffRole: isCustomer ? undefined : (dto.targetRole as StaffRoleEnum),
      restaurantId: dto.restaurantId || undefined,
      isActive: true,
      message: `Usuario '${dto.targetRole}' creado exitosamente.`,
    };
  }

  /**
   * Activar o desactivar estado de un usuario / empleado.
   */
  async updateUserStatus(
    targetUserId: string,
    isActive: boolean,
    callerUserId: string,
    callerSystemRole: string,
    callerStaffRole?: string,
    callerRestaurantId?: string
  ): Promise<{ id: string; isActive: boolean; message: string }> {
    if (targetUserId === callerUserId) {
      throw new ForbiddenException('No puede modificar su propio estado de actividad.');
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: { staffAssignments: true },
    });

    if (!targetUser) {
      throw new NotFoundException(`Usuario con ID '${targetUserId}' no encontrado.`);
    }

    const isSuperadmin = callerSystemRole === SystemRoleEnum.SUPERADMIN;
    const isRestaurantAdmin = callerStaffRole === StaffRoleEnum.RESTAURANT_ADMIN;

    if (!isSuperadmin && !isRestaurantAdmin) {
      throw new ForbiddenException('No cuenta con permisos para modificar el estado de usuarios.');
    }

    await this.applyStatusUpdate(targetUser, isActive, isRestaurantAdmin, callerRestaurantId);

    return {
      id: targetUserId,
      isActive,
      message: `Estado del usuario actualizado a ${isActive ? 'Activo' : 'Inactivo'}.`,
    };
  }
}
