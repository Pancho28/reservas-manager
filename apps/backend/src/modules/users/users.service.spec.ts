import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../../prisma/prisma.service';
import { GatewayClientService } from '../../common/services/gateway-client.service';
import { EmailAlreadyExistsException } from '../../common/exceptions/email-already-exists.exception';
import {
  EMAIL_ALREADY_EXISTS_MESSAGE,
  ERROR_CODES,
  StaffRoleEnum,
  SystemRoleEnum,
} from '@reservas/shared';

describe('UsersService (Unit Tests)', () => {
  let usersService: UsersService;
  let prismaService: jest.Mocked<any>;
  let gatewayClient: jest.Mocked<any>;

  beforeEach(async () => {
    prismaService = {
      user: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        upsert: jest.fn(),
      },
      restaurant: {
        findUnique: jest.fn(),
      },
      restaurantStaff: {
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      guest: {
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((callback) => callback(prismaService)),
    };

    gatewayClient = {
      registerUser: jest.fn(),
      deleteUser: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prismaService },
        { provide: GatewayClientService, useValue: gatewayClient },
      ],
    }).compile();

    usersService = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getUsers (Adaptive & Self-exclusion)', () => {
    it('debe excluir automáticamente al propio Superadmin de la lista (id != currentUserId)', async () => {
      const superadminId = 'superadmin-uuid-123';
      prismaService.user.findMany.mockResolvedValue([
        {
          id: 'user-456',
          email: 'sofia@trattoria.com',
          fullName: 'Sofía Martínez',
          phone: null,
          systemRole: 'STAFF',
          staffAssignments: [
            {
              staffRole: 'HOSTESS',
              restaurantId: 'rest-1',
              restaurant: { id: 'rest-1', name: 'Trattoria' },
              isActive: true,
            },
          ],
          createdAt: new Date('2026-10-24T00:00:00Z'),
        },
      ]);

      const result = await usersService.getUsers(
        superadminId,
        SystemRoleEnum.SUPERADMIN,
        undefined,
        undefined,
        {}
      );

      expect(prismaService.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { not: superadminId },
          }),
        })
      );
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('user-456');
    });

    it('debe filtrar forzosamente por el restaurante del Restaurant Admin', async () => {
      const adminId = 'admin-uuid-999';
      const restaurantId = 'rest-local-1';

      prismaService.user.findMany.mockResolvedValue([]);

      await usersService.getUsers(
        adminId,
        SystemRoleEnum.STAFF,
        StaffRoleEnum.RESTAURANT_ADMIN,
        restaurantId,
        {}
      );

      expect(prismaService.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { not: adminId },
            staffAssignments: {
              some: {
                restaurantId,
              },
            },
          }),
        })
      );
    });

    it('debe rechazar a comensales o roles sin privilegios con ForbiddenException', async () => {
      await expect(
        usersService.getUsers('cust-1', SystemRoleEnum.CUSTOMER, undefined, undefined, {})
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('createStaff (Restaurant Admin)', () => {
    it('debe prohibir a un Restaurant Admin crear otros RESTAURANT_ADMIN con ForbiddenException', async () => {
      const dto = {
        fullName: 'Otro Admin',
        email: 'otro@trattoria.com',
        staffRole: 'RESTAURANT_ADMIN' as any,
        tempPassword: 'Password123!',
      };

      await expect(usersService.createStaff('rest-1', dto)).rejects.toThrow(ForbiddenException);
      expect(prismaService.user.create).not.toHaveBeenCalled();
    });

    it('debe permitir crear HOSTESS para su propio restaurante y sincronizar con Gateway', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.user.create.mockResolvedValue({
        id: 'hostess-id',
        email: 'sofia@trattoria.com',
        fullName: 'Sofía Martínez',
        systemRole: 'STAFF',
      });
      gatewayClient.registerUser.mockResolvedValue({ success: true, gatewayUserId: 'hostess-id' });

      const dto = {
        fullName: 'Sofía Martínez',
        email: 'sofia@trattoria.com',
        staffRole: StaffRoleEnum.HOSTESS,
        tempPassword: 'Password123!',
      };

      const result = await usersService.createStaff('rest-1', dto);

      expect(prismaService.user.create).toHaveBeenCalled();
      expect(prismaService.restaurantStaff.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          restaurantId: 'rest-1',
          staffRole: StaffRoleEnum.HOSTESS,
          isActive: true,
        }),
      });
      expect(gatewayClient.registerUser).toHaveBeenCalled();
      expect(result.staffRole).toBe(StaffRoleEnum.HOSTESS);
    });

    it('debe lanzar EmailAlreadyExistsException cuando Restaurant Admin intenta crear personal con un email existente', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        id: 'existing-user',
        email: 'sofia@trattoria.com',
      });

      const dto = {
        fullName: 'Sofía Martínez',
        email: 'SofIa@Trattoria.com',
        staffRole: StaffRoleEnum.HOSTESS,
        tempPassword: 'Password123!',
      };

      await expect(usersService.createStaff('rest-1', dto)).rejects.toThrow(
        EmailAlreadyExistsException
      );

      try {
        await usersService.createStaff('rest-1', dto);
      } catch (err) {
        const exception = err as EmailAlreadyExistsException;
        expect(exception.getResponse()).toEqual(
          expect.objectContaining({
            code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
            message: EMAIL_ALREADY_EXISTS_MESSAGE,
          })
        );
      }
      expect(prismaService.user.create).not.toHaveBeenCalled();
    });
  });

  describe('createAdminUser (Superadmin)', () => {
    it('debe prohibir estrictamente la creación de SUPERADMIN por API', async () => {
      const dto = {
        fullName: 'Hacker Admin',
        email: 'hacker@admin.com',
        targetRole: SystemRoleEnum.SUPERADMIN,
        tempPassword: 'Password123!',
      };

      await expect(usersService.createAdminUser('superadmin-id', dto)).rejects.toThrow(
        ForbiddenException
      );
    });

    it('debe lanzar EmailAlreadyExistsException cuando Superadmin intenta crear un usuario con email ya existente', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        id: 'existing-admin',
        email: 'gerardo@trattoria.com',
      });

      const dto = {
        fullName: 'Gerardo Blanco',
        email: 'gerardo@trattoria.com',
        targetRole: StaffRoleEnum.RESTAURANT_ADMIN,
        restaurantId: 'rest-1',
        tempPassword: 'Password123!',
      };

      await expect(usersService.createAdminUser('superadmin-id', dto)).rejects.toThrow(
        EmailAlreadyExistsException
      );
      expect(prismaService.user.create).not.toHaveBeenCalled();
    });
  });

  describe('updateUserStatus & getMe (Sincronización Dual de Estado)', () => {
    it('debe impedir que un usuario modifique su propio estado de actividad', async () => {
      await expect(
        usersService.updateUserStatus(
          'user-1',
          false,
          'user-1',
          SystemRoleEnum.SUPERADMIN
        )
      ).rejects.toThrow(ForbiddenException);
    });

    it('cuando RESTAURANT_ADMIN desactiva o reactiva un empleado, debe sincronizar ambas tablas (users y restaurant_staff)', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        id: 'staff-1',
        systemRole: 'STAFF',
        isActive: true,
        staffAssignments: [
          { id: 'assign-1', restaurantId: 'rest-1', userId: 'staff-1', isActive: true },
        ],
      });

      await usersService.updateUserStatus(
        'staff-1',
        false,
        'admin-1',
        SystemRoleEnum.STAFF,
        StaffRoleEnum.RESTAURANT_ADMIN,
        'rest-1'
      );

      expect(prismaService.restaurantStaff.update).toHaveBeenCalledWith({
        where: { id: 'assign-1' },
        data: { isActive: false },
      });
      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: 'staff-1' },
        data: { isActive: false },
      });
    });

    it('debe lanzar ForbiddenException en getMe si un usuario STAFF no posee asignaciones activas', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        id: 'staff-inactive',
        email: 'lala@gmail.com',
        fullName: 'Lala',
        phone: null,
        systemRole: 'STAFF',
        isActive: true,
        staffAssignments: [],
        createdAt: new Date('2026-11-01T00:00:00Z'),
      });

      await expect(usersService.getMe('staff-inactive')).rejects.toThrow(ForbiddenException);
    });
  });
});
