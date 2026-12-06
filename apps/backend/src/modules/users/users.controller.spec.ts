import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RestaurantTenantGuard } from '../auth/guards/restaurant-tenant.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';

describe('UsersController (Unit Tests)', () => {
  let controller: UsersController;
  let usersService: jest.Mocked<any>;

  beforeEach(async () => {
    usersService = {
      getMe: jest.fn(),
      syncUser: jest.fn(),
      getUsers: jest.fn(),
      createStaff: jest.fn(),
      createAdminUser: jest.fn(),
      updateUserStatus: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: usersService },
        { provide: PrismaService, useValue: {} },
        ContextHeaderGuard,
        RestaurantTenantGuard,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getUsers', () => {
    it('debe invocar a UsersService.getUsers con el contexto resuelto del request', async () => {
      const userContext: any = {
        userId: 'admin-1',
        role: SystemRoleEnum.SUPERADMIN,
        staffRole: undefined,
        restaurantId: undefined,
      };
      const query: any = { search: 'Carlos' };

      usersService.getUsers.mockResolvedValue([]);

      await controller.getUsers(userContext, query);

      expect(usersService.getUsers).toHaveBeenCalledWith(
        'admin-1',
        SystemRoleEnum.SUPERADMIN,
        undefined,
        undefined,
        query
      );
    });
  });

  describe('createStaff', () => {
    it('debe permitir crear staff si el usuario es RESTAURANT_ADMIN y posee restaurantId', async () => {
      const userContext: any = {
        userId: 'admin-local-1',
        role: SystemRoleEnum.STAFF,
        staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
        restaurantId: 'rest-123',
      };
      const dto: any = {
        fullName: 'Sofía',
        email: 'sofia@trattoria.com',
        staffRole: StaffRoleEnum.HOSTESS,
        tempPassword: 'Password123!',
      };

      usersService.createStaff.mockResolvedValue({ id: 'staff-created' });

      const result = await controller.createStaff(userContext, dto);
      expect(result).toEqual({ id: 'staff-created' });
      expect(usersService.createStaff).toHaveBeenCalledWith('rest-123', dto);
    });

    it('debe lanzar ForbiddenException si quien intenta crear no es RESTAURANT_ADMIN ni SUPERADMIN', async () => {
      const userContext: any = {
        userId: 'waiter-1',
        role: SystemRoleEnum.STAFF,
        staffRole: StaffRoleEnum.WAITER,
        restaurantId: 'rest-123',
      };
      const dto: any = {
        fullName: 'Otro',
        email: 'otro@trattoria.com',
        staffRole: StaffRoleEnum.WAITER,
      };

      await expect(controller.createStaff(userContext, dto)).rejects.toThrow(ForbiddenException);
      expect(usersService.createStaff).not.toHaveBeenCalled();
    });

    it('debe lanzar ForbiddenException si falta el contexto de restaurantId', async () => {
      const userContext: any = {
        userId: 'admin-local-1',
        role: SystemRoleEnum.STAFF,
        staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
        restaurantId: undefined,
      };
      const dto: any = { fullName: 'Sofía' };

      await expect(controller.createStaff(userContext, dto)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('createAdminUser', () => {
    it('debe delegar la creación administrativa al servicio', async () => {
      const dto: any = {
        fullName: 'Admin Restaurante',
        email: 'admin@rest.com',
        restaurantId: 'rest-1',
        staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
        tempPassword: 'Password123!',
      };

      usersService.createAdminUser.mockResolvedValue({ id: 'new-admin-id' });

      const result = await controller.createAdminUser('superadmin-id', dto);
      expect(result).toEqual({ id: 'new-admin-id' });
      expect(usersService.createAdminUser).toHaveBeenCalledWith('superadmin-id', dto);
    });
  });

  describe('updateUserStatus', () => {
    it('debe delegar la actualización de estado al servicio', async () => {
      const userContext: any = {
        userId: 'admin-local-1',
        role: SystemRoleEnum.STAFF,
        staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
        restaurantId: 'rest-123',
      };
      const dto: any = { isActive: false };

      usersService.updateUserStatus.mockResolvedValue({ id: 'assignment-1', isActive: false, message: 'OK' });

      const result = await controller.updateUserStatus('target-user-1', dto, userContext);
      expect(result.isActive).toBe(false);
      expect(usersService.updateUserStatus).toHaveBeenCalledWith(
        'target-user-1',
        false,
        'admin-local-1',
        SystemRoleEnum.STAFF,
        StaffRoleEnum.RESTAURANT_ADMIN,
        'rest-123'
      );
    });
  });
});
