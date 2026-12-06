import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ReservationStatus, TableStatus } from '@prisma/client';
import { ReservationStatusEnum, TableStatusEnum } from '@reservas/shared';
import {
  REVIEW_DISPATCH_QUEUE_TOKEN,
  REVIEW_INVITATION_DELAY_MS,
  SEND_REVIEW_INVITATION_JOB,
} from '../../jobs/review-queue.constants';
import { PrismaService } from '../../prisma/prisma.service';
import { FloorManagementService } from './floor-management.service';

interface MockTx {
  reservation: { findFirst: jest.Mock; update: jest.Mock };
  table: { findFirst: jest.Mock; update: jest.Mock };
}

describe('FloorManagementService', () => {
  let service: FloorManagementService;
  let reviewQueueMock: { add: jest.Mock };
  let txMock: MockTx;
  let prisma: {
    restaurantZone: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    table: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const restaurantId = 'f5e9d381-8b01-441f-a2e1-4c5b6a789012';
  const zoneId = 'c1f7a290-75d1-4cb3-91ea-02a83e020001';
  const tableId = 'd2f7a290-75d1-4cb3-91ea-02a83e020002';
  const reservationId = 'a1b2c3d4-e5f6-4a8b-9c0d-1e2f3a4b5c6d';

  beforeEach(async () => {
    txMock = {
      reservation: { findFirst: jest.fn(), update: jest.fn() },
      table: { findFirst: jest.fn(), update: jest.fn() },
    };

    prisma = {
      restaurantZone: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      table: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: MockTx) => Promise<unknown>) => cb(txMock)),
    };

    reviewQueueMock = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FloorManagementService,
        { provide: PrismaService, useValue: prisma },
        { provide: REVIEW_DISPATCH_QUEUE_TOKEN, useValue: reviewQueueMock },
      ],
    }).compile();

    service = module.get<FloorManagementService>(FloorManagementService);
  });

  it('debe devolver el layout 2D ordenado por zonas incluyendo currentReservation en mesas ocupadas', async () => {
    prisma.restaurantZone.findMany.mockResolvedValue([
      {
        id: zoneId,
        restaurantId,
        name: 'Terraza Exterior',
        displayOrder: 1,
        tables: [
          {
            id: tableId,
            restaurantId,
            zoneId,
            identifier: 'T1',
            capacity: 4,
            gridX: 120,
            gridY: 240,
            status: TableStatus.OCCUPIED,
            isActive: true,
            reservations: [
              {
                id: reservationId,
                partySize: 4,
                startTime: '19:30:00',
                status: ReservationStatus.ATTENDED,
                user: null,
                guest: { fullName: 'Mariana Gómez' },
              },
            ],
          },
          {
            id: 't2-id',
            restaurantId,
            zoneId,
            identifier: 'T2',
            capacity: 2,
            gridX: 320,
            gridY: 240,
            status: TableStatus.AVAILABLE,
            isActive: true,
            reservations: [
              {
                id: 'old-res',
                partySize: 2,
                startTime: '12:00:00',
                status: ReservationStatus.ATTENDED,
                user: { fullName: 'Carlos' },
                guest: null,
              },
            ],
          },
        ],
      },
    ]);

    const result = await service.getFloorLayout(restaurantId, { date: '2026-11-25' });

    expect(result.restaurantId).toBe(restaurantId);
    expect(result.date).toBe('2026-11-25');
    expect(result.zones).toHaveLength(1);
    expect(result.zones[0].tables[0].currentReservation).toEqual({
      id: reservationId,
      partySize: 4,
      customerName: 'Mariana Gómez',
      startTime: '19:30:00',
      status: ReservationStatusEnum.ATTENDED,
    });
    expect(result.zones[0].tables[1].currentReservation).toBeNull();
  });

  it('debe impedir eliminar una zona que todavía posee mesas asignadas', async () => {
    prisma.restaurantZone.findFirst.mockResolvedValue({
      id: zoneId,
      restaurantId,
      name: 'Terraza Exterior',
      displayOrder: 1,
      _count: { tables: 2 },
    });

    await expect(service.deleteZone(restaurantId, zoneId)).rejects.toThrow(
      ConflictException
    );
    expect(prisma.restaurantZone.delete).not.toHaveBeenCalled();
  });

  it('debe crear una mesa nueva y rechazar identificador duplicado en el mismo restaurante', async () => {
    prisma.restaurantZone.findFirst.mockResolvedValue({ id: zoneId, restaurantId });
    prisma.table.findFirst.mockResolvedValueOnce(null);
    prisma.table.create.mockResolvedValue({
      id: tableId,
      restaurantId,
      zoneId,
      identifier: 'T1',
      capacity: 4,
      gridX: 200,
      gridY: 300,
      status: TableStatus.AVAILABLE,
      isActive: true,
      zone: { name: 'Terraza Exterior' },
    });

    const created = await service.createTable(restaurantId, {
      zoneId,
      identifier: 'T1',
      capacity: 4,
      gridX: 200,
      gridY: 300,
    });
    expect(created.identifier).toBe('T1');
    expect(created.status).toBe(TableStatusEnum.AVAILABLE);

    prisma.table.findFirst.mockResolvedValueOnce({ id: 'existing-table', identifier: 'T1' });
    await expect(
      service.createTable(restaurantId, {
        zoneId,
        identifier: 'T1',
        capacity: 4,
        gridX: 200,
        gridY: 300,
      })
    ).rejects.toThrow(ConflictException);
  });

  it('debe actualizar el estado de una mesa verificando pertenencia al restaurante', async () => {
    prisma.table.findFirst.mockResolvedValue({ id: tableId, restaurantId });
    prisma.table.update.mockResolvedValue({ id: tableId, status: TableStatus.CLEANING });

    const updated = await service.updateTableStatus(restaurantId, tableId, {
      status: TableStatusEnum.CLEANING,
    });

    expect(updated).toEqual({ id: tableId, status: TableStatusEnum.CLEANING });
  });

  it('debe ejecutar checkInReservation atómicamente actualizando reserva (ATTENDED) y mesa (OCCUPIED)', async () => {
    txMock.reservation.findFirst.mockResolvedValue({
      id: reservationId,
      restaurantId,
      status: ReservationStatus.CONFIRMED,
      tableId: null,
    });
    txMock.table.findFirst.mockResolvedValue({
      id: tableId,
      restaurantId,
      isActive: true,
    });
    const attendedAt = new Date('2026-11-25T19:35:00.000Z');
    txMock.reservation.update.mockResolvedValue({
      id: reservationId,
      status: ReservationStatus.ATTENDED,
      tableId,
      attendedAt,
      user: null,
      guest: { email: 'mariana@example.com', fullName: 'Mariana Gómez' },
    });
    txMock.table.update.mockResolvedValue({ id: tableId, status: TableStatus.OCCUPIED });

    const response = await service.checkInReservation(restaurantId, reservationId, {
      tableId,
    });

    expect(txMock.table.update).toHaveBeenCalledWith({
      where: { id: tableId },
      data: { status: TableStatus.OCCUPIED },
    });
    expect(txMock.reservation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: reservationId },
        data: expect.objectContaining({
          status: ReservationStatus.ATTENDED,
          tableId,
        }),
      })
    );
    expect(reviewQueueMock.add).toHaveBeenCalledWith(
      SEND_REVIEW_INVITATION_JOB,
      {
        reservationId,
        restaurantId,
        guestEmail: 'mariana@example.com',
        guestName: 'Mariana Gómez',
      },
      { delay: REVIEW_INVITATION_DELAY_MS }
    );
    expect(response).toEqual({
      reservationId,
      status: ReservationStatusEnum.ATTENDED,
      tableId,
      attendedAt: attendedAt.toISOString(),
      reviewJobScheduled: true,
    });
  });

  it('debe lanzar NotFoundException o BadRequestException si la reserva en check-in no existe o está cancelada', async () => {
    txMock.reservation.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.checkInReservation(restaurantId, reservationId, {})
    ).rejects.toThrow(NotFoundException);

    txMock.reservation.findFirst.mockResolvedValueOnce({
      id: reservationId,
      restaurantId,
      status: ReservationStatus.CANCELLED,
    });
    await expect(
      service.checkInReservation(restaurantId, reservationId, {})
    ).rejects.toThrow(BadRequestException);
  });
});
