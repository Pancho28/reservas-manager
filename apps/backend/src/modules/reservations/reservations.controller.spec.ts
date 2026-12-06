import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ReservationStatusEnum, StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RestaurantTenantGuard } from '../auth/guards/restaurant-tenant.guard';
import { IUserContext } from '../auth/decorators/current-user.decorator';
import { ReservationsController } from './reservations.controller';
import { ReservationsService } from './reservations.service';

describe('ReservationsController (Unit & RBAC Tests)', () => {
  const originalEnv = process.env;
  let controller: ReservationsController;
  let service: {
    createReservation: jest.Mock;
    getReservationByManageToken: jest.Mock;
    cancelReservationByToken: jest.Mock;
    lookupGuestReservationsByEmail: jest.Mock;
    getCustomerReservations: jest.Mock;
    getRestaurantReservations: jest.Mock;
    updateReservationStatus: jest.Mock;
  };

  beforeEach(async () => {
    process.env = { ...originalEnv };
    delete process.env.INTERNAL_API_KEY;
    service = {
      createReservation: jest.fn(),
      getReservationByManageToken: jest.fn(),
      cancelReservationByToken: jest.fn(),
      lookupGuestReservationsByEmail: jest.fn(),
      getCustomerReservations: jest.fn(),
      getRestaurantReservations: jest.fn(),
      updateReservationStatus: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReservationsController],
      providers: [
        { provide: ReservationsService, useValue: service },
        { provide: PrismaService, useValue: {} },
        ContextHeaderGuard,
        RestaurantTenantGuard,
      ],
    }).compile();

    controller = module.get<ReservationsController>(ReservationsController);
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.clearAllMocks();
  });

  it('debe permitir crear reserva como Guest sin X-User-Id y como Customer con UUID válido', async () => {
    const dto = {
      restaurantId: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
      reservationDate: '2026-11-25',
      startTime: '19:30',
      partySize: 2,
    };
    service.createReservation.mockResolvedValue({ id: 'res-1' });

    await controller.create(dto, {});
    expect(service.createReservation).toHaveBeenCalledWith(dto, undefined);

    const customerUuid = 'b3e0c0a9-2d1f-4b08-9df2-123456789abc';
    await controller.create(dto, { 'x-user-id': customerUuid });
    expect(service.createReservation).toHaveBeenCalledWith(dto, customerUuid);

    expect(() => controller.create(dto, { 'x-user-id': 'not-a-uuid' })).toThrow(
      UnauthorizedException
    );
  });

  it('debe permitir consultar /reservations/my para el usuario autenticado', async () => {
    const customerCtx: IUserContext = {
      userId: 'b3e0c0a9-2d1f-4b08-9df2-123456789abc',
      role: SystemRoleEnum.CUSTOMER,
    };
    service.getCustomerReservations.mockResolvedValue([]);

    await controller.getMyReservations(customerCtx);
    expect(service.getCustomerReservations).toHaveBeenCalledWith(customerCtx.userId);
  });

  it('debe bloquear con 403 Forbidden a CUSTOMER en /reservations/restaurant y PATCH /reservations/:id/status', async () => {
    const customerCtx: IUserContext = {
      userId: 'cust-1',
      role: SystemRoleEnum.CUSTOMER,
    };

    await expect(controller.getRestaurantReservations(customerCtx, {})).rejects.toThrow(
      ForbiddenException
    );
    await expect(
      controller.updateStatus('res-1', customerCtx, { status: ReservationStatusEnum.ATTENDED })
    ).rejects.toThrow(ForbiddenException);
  });

  it.each([
    StaffRoleEnum.RESTAURANT_ADMIN,
    StaffRoleEnum.HOSTESS,
    StaffRoleEnum.WAITER,
    StaffRoleEnum.CASHIER,
  ])('debe permitir al staff del restaurante (%s) gestionar el libro de reservas', async (staffRole) => {
    const staffCtx: IUserContext = {
      userId: 'staff-1',
      role: SystemRoleEnum.STAFF,
      staffRole,
      restaurantId: 'rest-1',
    };
    service.getRestaurantReservations.mockResolvedValue([]);
    service.updateReservationStatus.mockResolvedValue({ id: 'res-1' });

    await controller.getRestaurantReservations(staffCtx, { date: '2026-11-25' });
    await controller.updateStatus('res-1', staffCtx, { status: ReservationStatusEnum.ATTENDED });

    expect(service.getRestaurantReservations).toHaveBeenCalledWith('rest-1', {
      date: '2026-11-25',
    });
    expect(service.updateReservationStatus).toHaveBeenCalledWith(
      'rest-1',
      'res-1',
      ReservationStatusEnum.ATTENDED
    );
  });

  it('debe delegar POST /reservations/manage/lookup hacia lookupGuestReservationsByEmail', async () => {
    service.lookupGuestReservationsByEmail.mockResolvedValue({
      requiresLogin: false,
      reservations: [],
    });

    const result = await controller.lookupGuestReservations({ email: 'invitado@example.com' });

    expect(service.lookupGuestReservationsByEmail).toHaveBeenCalledWith('invitado@example.com');
    expect(result).toEqual({ requiresLogin: false, reservations: [] });
  });
});
