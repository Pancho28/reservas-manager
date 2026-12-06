import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { StaffRoleEnum, SystemRoleEnum, TableStatusEnum } from '@reservas/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { IUserContext } from '../auth/decorators/current-user.decorator';
import { FloorManagementController } from './floor-management.controller';
import { FloorManagementService } from './floor-management.service';

describe('FloorManagementController', () => {
  let controller: FloorManagementController;
  let floorService: {
    getFloorLayout: jest.Mock;
    createZone: jest.Mock;
    updateZone: jest.Mock;
    deleteZone: jest.Mock;
    createTable: jest.Mock;
    updateTable: jest.Mock;
    updateTableStatus: jest.Mock;
    checkInReservation: jest.Mock;
  };

  const restaurantId = 'f5e9d381-8b01-441f-a2e1-4c5b6a789012';
  const hostessUser: IUserContext = {
    userId: 'u-hostess',
    role: SystemRoleEnum.STAFF,
    staffRole: StaffRoleEnum.HOSTESS,
    restaurantId,
  };
  const adminUser: IUserContext = {
    userId: 'u-admin',
    role: SystemRoleEnum.STAFF,
    staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
    restaurantId,
  };
  const waiterUser: IUserContext = {
    userId: 'u-waiter',
    role: SystemRoleEnum.STAFF,
    staffRole: StaffRoleEnum.WAITER,
    restaurantId,
  };
  const cashierUser: IUserContext = {
    userId: 'u-cashier',
    role: SystemRoleEnum.STAFF,
    staffRole: StaffRoleEnum.CASHIER,
    restaurantId,
  };
  const customerUser: IUserContext = {
    userId: 'u-customer',
    role: SystemRoleEnum.CUSTOMER,
  };

  beforeEach(async () => {
    floorService = {
      getFloorLayout: jest.fn().mockResolvedValue({ restaurantId, date: '2026-11-25', zones: [] }),
      createZone: jest.fn().mockResolvedValue({ id: 'zone-1', name: 'Terraza' }),
      updateZone: jest.fn(),
      deleteZone: jest.fn(),
      createTable: jest.fn(),
      updateTable: jest.fn(),
      updateTableStatus: jest.fn().mockResolvedValue({ id: 't-1', status: TableStatusEnum.OCCUPIED }),
      checkInReservation: jest.fn().mockResolvedValue({ reservationId: 'res-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FloorManagementController],
      providers: [
        { provide: FloorManagementService, useValue: floorService },
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();

    controller = module.get<FloorManagementController>(FloorManagementController);
  });

  it('debe permitir a HOSTESS consultar el plano, cambiar estado de mesa y hacer check-in', async () => {
    await controller.getLayout(hostessUser, { date: '2026-11-25' });
    expect(floorService.getFloorLayout).toHaveBeenCalledWith(restaurantId, { date: '2026-11-25' });

    await controller.updateTableStatus('t-1', { status: TableStatusEnum.OCCUPIED }, hostessUser);
    expect(floorService.updateTableStatus).toHaveBeenCalledWith(restaurantId, 't-1', {
      status: TableStatusEnum.OCCUPIED,
    });

    await controller.checkInReservation('res-1', { tableId: 't-1' }, hostessUser);
    expect(floorService.checkInReservation).toHaveBeenCalledWith(restaurantId, 'res-1', {
      tableId: 't-1',
    });
  });

  it('debe permitir a WAITER consultar el plano en solo lectura pero rechazar mutaciones operativas y estructurales', async () => {
    await controller.getLayout(waiterUser, { date: '2026-11-25' });
    expect(floorService.getFloorLayout).toHaveBeenCalledWith(restaurantId, { date: '2026-11-25' });

    await expect(
      controller.updateTableStatus('t-1', { status: TableStatusEnum.OCCUPIED }, waiterUser)
    ).rejects.toThrow(ForbiddenException);
    await expect(
      controller.checkInReservation('res-1', { tableId: 't-1' }, waiterUser)
    ).rejects.toThrow(ForbiddenException);
    await expect(
      controller.createZone({ name: 'Terraza', displayOrder: 1 }, waiterUser)
    ).rejects.toThrow(ForbiddenException);
    await expect(
      controller.createTable(
        { zoneId: 'z-1', identifier: 'T9', capacity: 4, gridX: 100, gridY: 100 },
        waiterUser
      )
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe permitir a RESTAURANT_ADMIN crear zonas y rechazar acceso al plano a CASHIER y CUSTOMER', async () => {
    await controller.createZone({ name: 'Terraza', displayOrder: 1 }, adminUser);
    expect(floorService.createZone).toHaveBeenCalledWith(restaurantId, {
      name: 'Terraza',
      displayOrder: 1,
    });

    await expect(
      controller.createZone({ name: 'Terraza', displayOrder: 1 }, hostessUser)
    ).rejects.toThrow(ForbiddenException);

    await expect(controller.getLayout(cashierUser, {})).rejects.toThrow(ForbiddenException);
    await expect(controller.getLayout(customerUser, {})).rejects.toThrow(ForbiddenException);
  });
});
