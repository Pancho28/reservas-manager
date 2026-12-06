import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';
import { RestaurantsController } from './restaurants.controller';
import { CitiesAdminController } from './cities-admin.controller';
import { RestaurantsService } from './restaurants.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RestaurantTenantGuard } from '../auth/guards/restaurant-tenant.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { IUserContext } from '../auth/decorators/current-user.decorator';

function createMockExecutionContext(
  handler: (...args: never[]) => unknown,
  controllerClass: unknown,
  userContext: IUserContext
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => controllerClass,
    switchToHttp: () => ({
      getRequest: () => ({ userContext }),
    }),
  } as unknown as ExecutionContext;
}

describe('RestaurantsController & CitiesAdminController (Unit & RBAC Tests)', () => {
  let restaurantsController: RestaurantsController;
  let citiesAdminController: CitiesAdminController;
  let rolesGuard: RolesGuard;
  let restaurantsService: {
    getOwnRestaurant: jest.Mock;
    updateOwnRestaurant: jest.Mock;
  };

  beforeEach(async () => {
    restaurantsService = {
      getOwnRestaurant: jest.fn(),
      updateOwnRestaurant: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [RestaurantsController, CitiesAdminController],
      providers: [
        { provide: RestaurantsService, useValue: restaurantsService },
        { provide: PrismaService, useValue: {} },
        ContextHeaderGuard,
        RestaurantTenantGuard,
        RolesGuard,
        Reflector,
      ],
    }).compile();

    restaurantsController = module.get<RestaurantsController>(RestaurantsController);
    citiesAdminController = module.get<CitiesAdminController>(CitiesAdminController);
    rolesGuard = module.get<RolesGuard>(RolesGuard);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET & PATCH /restaurants/me (RESTAURANT_ADMIN)', () => {
    const adminContext: IUserContext = {
      userId: 'admin-local-1',
      role: SystemRoleEnum.STAFF,
      staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
      restaurantId: 'rest-uuid-1',
    };

    it('debe permitir a RESTAURANT_ADMIN consultar el perfil de su propio restaurante', async () => {
      restaurantsService.getOwnRestaurant.mockResolvedValue({ id: 'rest-uuid-1', name: 'Bistró' });

      const result = await restaurantsController.getMyRestaurant(adminContext);

      expect(restaurantsService.getOwnRestaurant).toHaveBeenCalledWith('rest-uuid-1');
      expect(result.id).toBe('rest-uuid-1');
    });

    it('debe permitir a RESTAURANT_ADMIN actualizar descripción, dirección, bannerUrl y maxPaxPerSlot', async () => {
      const dto = {
        description: 'Cocina de autor',
        address: 'Av. Principal 100',
        bannerUrl: 'https://cdn.example.com/banner.jpg',
        maxPaxPerSlot: 35,
      };
      restaurantsService.updateOwnRestaurant.mockResolvedValue({ id: 'rest-uuid-1', ...dto });

      const result = await restaurantsController.updateMyRestaurant(adminContext, dto);

      expect(restaurantsService.updateOwnRestaurant).toHaveBeenCalledWith('rest-uuid-1', dto);
      expect(result.maxPaxPerSlot).toBe(35);
    });

    it('debe lanzar ForbiddenException si falta el restaurantId en el contexto', async () => {
      const contextWithoutRestaurant: IUserContext = {
        userId: 'admin-local-1',
        role: SystemRoleEnum.STAFF,
        staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
      };

      await expect(restaurantsController.getMyRestaurant(contextWithoutRestaurant)).rejects.toThrow(
        ForbiddenException
      );
      await expect(
        restaurantsController.updateMyRestaurant(contextWithoutRestaurant, { maxPaxPerSlot: 20 })
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Blindaje RBAC de Solo Lectura para Personal de Sala (HOSTESS / WAITER / CASHIER)', () => {
    const floorRoles = [StaffRoleEnum.HOSTESS, StaffRoleEnum.WAITER, StaffRoleEnum.CASHIER];

    it.each(floorRoles)(
      'debe rechazar con 403 Forbidden a %s al intentar consultar o editar /restaurants/me',
      async (staffRole) => {
        const floorContext: IUserContext = {
          userId: 'staff-1',
          role: SystemRoleEnum.STAFF,
          staffRole,
          restaurantId: 'rest-uuid-1',
        };

        await expect(restaurantsController.getMyRestaurant(floorContext)).rejects.toThrow(
          ForbiddenException
        );
        await expect(
          restaurantsController.updateMyRestaurant(floorContext, { address: 'Hack 123' })
        ).rejects.toThrow(ForbiddenException);
      }
    );

    it.each(floorRoles)(
      'debe rechazar con 403 Forbidden mediante RolesGuard a %s en mutaciones de ciudades y restaurantes',
      (staffRole) => {
        const floorContext: IUserContext = {
          userId: 'staff-1',
          role: SystemRoleEnum.STAFF,
          staffRole,
          restaurantId: 'rest-uuid-1',
        };

        const protectedRoutes: Array<{ handler: (...args: never[]) => unknown; controller: unknown }> = [
          { handler: CitiesAdminController.prototype.findAllAdmin as never, controller: CitiesAdminController },
          { handler: CitiesAdminController.prototype.createCity as never, controller: CitiesAdminController },
          { handler: CitiesAdminController.prototype.updateCity as never, controller: CitiesAdminController },
          { handler: CitiesAdminController.prototype.updateStatus as never, controller: CitiesAdminController },
          { handler: RestaurantsController.prototype.findAllAdmin as never, controller: RestaurantsController },
          { handler: RestaurantsController.prototype.create as never, controller: RestaurantsController },
          { handler: RestaurantsController.prototype.update as never, controller: RestaurantsController },
          { handler: RestaurantsController.prototype.updateStatus as never, controller: RestaurantsController },
        ];

        for (const route of protectedRoutes) {
          const ctx = createMockExecutionContext(route.handler, route.controller, floorContext);
          expect(() => rolesGuard.canActivate(ctx)).toThrow(ForbiddenException);
        }
      }
    );
  });
});
