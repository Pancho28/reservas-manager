import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ReservationStatus } from '@prisma/client';
import { PacingEngineService } from './pacing-engine.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('PacingEngineService', () => {
  let service: PacingEngineService;
  let prisma: {
    restaurant: { findUnique: jest.Mock; update: jest.Mock };
    operatingHours: { findMany: jest.Mock; deleteMany: jest.Mock; createMany: jest.Mock };
    reservation: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      restaurant: { findUnique: jest.fn(), update: jest.fn() },
      operatingHours: { findMany: jest.fn(), deleteMany: jest.fn(), createMany: jest.fn() },
      reservation: { findMany: jest.fn() },
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PacingEngineService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<PacingEngineService>(PacingEngineService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getRestaurantAvailability', () => {
    it('debe generar slots cada 30 minutos y descontar reservas activas contra maxPaxPerSlot', async () => {
      prisma.restaurant.findUnique.mockResolvedValue({
        id: 'rest-1',
        slug: 'la-trattoria',
        maxPaxPerSlot: 10,
        isActive: true,
        city: { isActive: true },
      });

      prisma.operatingHours.findMany.mockResolvedValue([
        {
          id: 'oh-1',
          restaurantId: 'rest-1',
          dayOfWeek: 5, // Viernes 2026-11-20
          shiftName: 'Almuerzo',
          openTime: '12:00:00',
          closeTime: '13:30:00',
          slotDurationMinutes: 90,
          isClosed: false,
        },
      ]);

      prisma.reservation.findMany.mockResolvedValue([
        { startTime: '12:00:00', partySize: 4 },
        { startTime: '12:30:00', partySize: 8 },
      ]);

      const result = await service.getRestaurantAvailability('la-trattoria', {
        date: '2026-11-20',
        partySize: 4,
      });

      expect(prisma.reservation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            restaurantId: 'rest-1',
            status: {
              in: [
                ReservationStatus.PENDING,
                ReservationStatus.CONFIRMED,
                ReservationStatus.ATTENDED,
              ],
            },
          }),
        })
      );

      expect(result).toEqual({
        restaurantId: 'rest-1',
        date: '2026-11-20',
        partySize: 4,
        maxPaxPerSlot: 10,
        shifts: [
          {
            shiftName: 'Almuerzo',
            slots: [
              { time: '12:00:00', available: true, remainingPax: 6 },
              { time: '12:30:00', available: false, remainingPax: 2 },
              { time: '13:00:00', available: true, remainingPax: 10 },
            ],
          },
        ],
      });
    });

    it('debe respetar saltos de 60 minutos cuando slotDurationMinutes es 60', async () => {
      prisma.restaurant.findUnique.mockResolvedValue({
        id: 'rest-1',
        slug: 'la-trattoria',
        maxPaxPerSlot: 20,
        isActive: true,
        city: { isActive: true },
      });
      prisma.operatingHours.findMany.mockResolvedValue([
        {
          id: 'oh-2',
          restaurantId: 'rest-1',
          dayOfWeek: 5,
          shiftName: 'Cena',
          openTime: '19:00:00',
          closeTime: '21:00:00',
          slotDurationMinutes: 60,
          isClosed: false,
        },
      ]);
      prisma.reservation.findMany.mockResolvedValue([]);

      const result = await service.getRestaurantAvailability('la-trattoria', {
        date: '2026-11-20',
        partySize: 2,
      });

      expect(result.shifts[0].slots).toEqual([
        { time: '19:00:00', available: true, remainingPax: 20 },
        { time: '20:00:00', available: true, remainingPax: 20 },
      ]);
    });

    it('debe lanzar NotFoundException si el restaurante no existe o está inactivo', async () => {
      prisma.restaurant.findUnique.mockResolvedValue({
        id: 'rest-1',
        isActive: false,
        city: { isActive: true },
      });

      await expect(
        service.getRestaurantAvailability('la-trattoria', {
          date: '2026-11-20',
          partySize: 2,
        })
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('replaceOperatingHoursConfig', () => {
    it('debe reemplazar turnos en transacción y actualizar maxPaxPerSlot', async () => {
      prisma.restaurant.findUnique
        .mockResolvedValueOnce({ id: 'rest-1', maxPaxPerSlot: 20 })
        .mockResolvedValueOnce({
          id: 'rest-1',
          maxPaxPerSlot: 30,
          operatingHours: [
            {
              id: 'oh-1',
              restaurantId: 'rest-1',
              dayOfWeek: 1,
              shiftName: 'Almuerzo',
              openTime: '12:00:00',
              closeTime: '15:00:00',
              slotDurationMinutes: 30,
              isClosed: false,
            },
          ],
        });

      const txMock = {
        restaurant: { update: jest.fn() },
        operatingHours: { deleteMany: jest.fn(), createMany: jest.fn() },
      };
      prisma.$transaction.mockImplementation(
        async (callback: (tx: typeof txMock) => Promise<void>) => callback(txMock)
      );

      const result = await service.replaceOperatingHoursConfig('rest-1', {
        maxPaxPerSlot: 30,
        shifts: [
          {
            dayOfWeek: 1,
            shiftName: 'Almuerzo',
            openTime: '12:00',
            closeTime: '15:00',
            slotDurationMinutes: 30,
            isClosed: false,
          },
        ],
      });

      expect(txMock.restaurant.update).toHaveBeenCalledWith({
        where: { id: 'rest-1' },
        data: { maxPaxPerSlot: 30 },
      });
      expect(txMock.operatingHours.deleteMany).toHaveBeenCalledWith({
        where: { restaurantId: 'rest-1' },
      });
      expect(txMock.operatingHours.createMany).toHaveBeenCalledWith({
        data: [
          {
            restaurantId: 'rest-1',
            dayOfWeek: 1,
            shiftName: 'Almuerzo',
            openTime: '12:00:00',
            closeTime: '15:00:00',
            slotDurationMinutes: 30,
            isClosed: false,
          },
        ],
      });
      expect(result.maxPaxPerSlot).toBe(30);
    });

    it('debe rechazar con BadRequestException turnos solapados o con cierre <= apertura', async () => {
      await expect(
        service.replaceOperatingHoursConfig('rest-1', {
          shifts: [
            {
              dayOfWeek: 1,
              shiftName: 'Almuerzo',
              openTime: '15:00',
              closeTime: '14:00',
            },
          ],
        })
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.replaceOperatingHoursConfig('rest-1', {
          shifts: [
            {
              dayOfWeek: 1,
              shiftName: 'Almuerzo',
              openTime: '12:00',
              closeTime: '16:00',
            },
            {
              dayOfWeek: 1,
              shiftName: 'Cena',
              openTime: '15:30',
              closeTime: '20:00',
            },
          ],
        })
      ).rejects.toThrow(BadRequestException);
    });
  });
});
