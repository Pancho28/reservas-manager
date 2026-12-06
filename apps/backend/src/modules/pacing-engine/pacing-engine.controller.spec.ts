import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';
import { PacingEngineController } from './pacing-engine.controller';
import { PacingEngineService } from './pacing-engine.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RestaurantTenantGuard } from '../auth/guards/restaurant-tenant.guard';
import { IUserContext } from '../auth/decorators/current-user.decorator';

describe('PacingEngineController (Unit & RBAC Tests)', () => {
  let controller: PacingEngineController;
  let pacingService: {
    getRestaurantAvailability: jest.Mock;
    getOperatingHoursConfig: jest.Mock;
    replaceOperatingHoursConfig: jest.Mock;
  };

  beforeEach(async () => {
    pacingService = {
      getRestaurantAvailability: jest.fn(),
      getOperatingHoursConfig: jest.fn(),
      replaceOperatingHoursConfig: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PacingEngineController],
      providers: [
        { provide: PacingEngineService, useValue: pacingService },
        { provide: PrismaService, useValue: {} },
        ContextHeaderGuard,
        RestaurantTenantGuard,
      ],
    }).compile();

    controller = module.get<PacingEngineController>(PacingEngineController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('debe permitir la consulta pública de disponibilidad por slug', async () => {
    pacingService.getRestaurantAvailability.mockResolvedValue({
      restaurantId: 'rest-1',
      date: '2026-11-20',
      partySize: 4,
      maxPaxPerSlot: 20,
      shifts: [],
    });

    const result = await controller.getAvailability('la-trattoria', {
      date: '2026-11-20',
      partySize: 4,
    });

    expect(pacingService.getRestaurantAvailability).toHaveBeenCalledWith('la-trattoria', {
      date: '2026-11-20',
      partySize: 4,
    });
    expect(result.restaurantId).toBe('rest-1');
  });

  it('debe permitir a RESTAURANT_ADMIN consultar y reemplazar /restaurants/me/operating-hours', async () => {
    const adminContext: IUserContext = {
      userId: 'user-admin',
      role: SystemRoleEnum.STAFF,
      staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
      restaurantId: 'rest-1',
    };
    const payload = { maxPaxPerSlot: 25, shifts: [] };

    pacingService.getOperatingHoursConfig.mockResolvedValue({
      restaurantId: 'rest-1',
      maxPaxPerSlot: 25,
      operatingHours: [],
    });
    pacingService.replaceOperatingHoursConfig.mockResolvedValue({
      restaurantId: 'rest-1',
      maxPaxPerSlot: 25,
      operatingHours: [],
    });

    await controller.getMyOperatingHours(adminContext);
    await controller.replaceMyOperatingHours(adminContext, payload);

    expect(pacingService.getOperatingHoursConfig).toHaveBeenCalledWith('rest-1');
    expect(pacingService.replaceOperatingHoursConfig).toHaveBeenCalledWith('rest-1', payload);
  });

  it('debe permitir a SUPERADMIN configurar /restaurants/:id/operating-hours', async () => {
    const superadminContext: IUserContext = {
      userId: 'super-1',
      role: SystemRoleEnum.SUPERADMIN,
    };
    const payload = { maxPaxPerSlot: 40, shifts: [] };
    pacingService.replaceOperatingHoursConfig.mockResolvedValue({
      restaurantId: 'rest-2',
      maxPaxPerSlot: 40,
      operatingHours: [],
    });

    await controller.replaceRestaurantOperatingHours('rest-2', superadminContext, payload);

    expect(pacingService.replaceOperatingHoursConfig).toHaveBeenCalledWith('rest-2', payload);
  });

  it.each([
    { role: SystemRoleEnum.STAFF, staffRole: StaffRoleEnum.HOSTESS },
    { role: SystemRoleEnum.STAFF, staffRole: StaffRoleEnum.WAITER },
    { role: SystemRoleEnum.STAFF, staffRole: StaffRoleEnum.CASHIER },
    { role: SystemRoleEnum.CUSTOMER, staffRole: undefined },
  ])(
    'debe bloquear con 403 Forbidden a ($role / $staffRole) en endpoints de horarios',
    async ({ role, staffRole }) => {
      const ctx: IUserContext = {
        userId: 'u-1',
        role,
        staffRole,
        restaurantId: 'rest-1',
      };

      await expect(controller.getMyOperatingHours(ctx)).rejects.toThrow(ForbiddenException);
      await expect(controller.replaceMyOperatingHours(ctx, { shifts: [] })).rejects.toThrow(
        ForbiddenException
      );
      await expect(
        controller.replaceRestaurantOperatingHours('rest-1', ctx, { shifts: [] })
      ).rejects.toThrow(ForbiddenException);
    }
  );
});
