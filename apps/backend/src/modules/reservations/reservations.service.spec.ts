import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ReservationStatus } from '@prisma/client';
import { ReservationStatusEnum } from '@reservas/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import {
  REVIEW_DISPATCH_QUEUE_TOKEN,
  REVIEW_INVITATION_DELAY_MS,
  SEND_REVIEW_INVITATION_JOB,
} from '../../jobs/review-queue.constants';
import { ReservationsService } from './reservations.service';

interface MockPrismaTx {
  restaurant: { findUnique: jest.Mock };
  operatingHours: { findMany: jest.Mock };
  reservation: { findMany: jest.Mock; create: jest.Mock };
  user: { findUnique: jest.Mock };
  guest: { findFirst: jest.Mock; create: jest.Mock; update: jest.Mock };
}

describe('ReservationsService', () => {
  let service: ReservationsService;
  let mailService: { sendReservationConfirmation: jest.Mock };
  let reviewQueue: { add: jest.Mock };
  let prisma: {
    user: { findUnique: jest.Mock };
    reservation: { findUnique: jest.Mock; findMany: jest.Mock; update: jest.Mock };
    $transaction: jest.Mock;
  };
  let txMock: MockPrismaTx;

  beforeEach(async () => {
    txMock = {
      restaurant: { findUnique: jest.fn() },
      operatingHours: { findMany: jest.fn() },
      reservation: { findMany: jest.fn(), create: jest.fn() },
      user: { findUnique: jest.fn() },
      guest: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    };

    prisma = {
      user: {
        findUnique: jest.fn(),
      },
      reservation: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: MockPrismaTx) => Promise<unknown>) => cb(txMock)),
    };

    mailService = {
      sendReservationConfirmation: jest.fn().mockResolvedValue({ sent: true }),
    };
    reviewQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: mailService },
        { provide: REVIEW_DISPATCH_QUEUE_TOKEN, useValue: reviewQueue },
      ],
    }).compile();

    service = module.get<ReservationsService>(ReservationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  function setupOpenSlotTransaction(occupiedPax: number, maxPaxPerSlot = 20) {
    txMock.restaurant.findUnique.mockResolvedValue({
      id: 'rest-1',
      name: 'La Trattoria',
      slug: 'la-trattoria',
      maxPaxPerSlot,
      isActive: true,
      city: { isActive: true },
    });
    txMock.operatingHours.findMany.mockResolvedValue([
      {
        id: 'oh-1',
        dayOfWeek: 3,
        shiftName: 'Cena',
        openTime: '19:00:00',
        closeTime: '23:00:00',
        slotDurationMinutes: 30,
        isClosed: false,
      },
    ]);
    txMock.reservation.findMany.mockResolvedValue(
      occupiedPax > 0 ? [{ startTime: '19:30:00', partySize: occupiedPax }] : []
    );
  }

  describe('createReservation', () => {
    it('debe crear una reserva para CUSTOMER autenticado validando pacing atómico y enviando correo', async () => {
      setupOpenSlotTransaction(6, 20);
      txMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        fullName: 'Carlos Mendoza',
        email: 'carlos@example.com',
      });
      txMock.reservation.create.mockResolvedValue({
        id: 'res-1',
        status: ReservationStatus.CONFIRMED,
        manageToken: 'tok_mockedtoken123',
        reservationDate: new Date('2026-11-25T00:00:00.000Z'),
        startTime: '19:30:00',
        partySize: 4,
      });

      const result = await service.createReservation(
        {
          restaurantId: 'rest-1',
          reservationDate: '2026-11-25',
          startTime: '19:30',
          partySize: 4,
          notes: 'Aniversario',
        },
        'user-1'
      );

      expect(txMock.guest.create).not.toHaveBeenCalled();
      expect(txMock.reservation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            restaurantId: 'rest-1',
            userId: 'user-1',
            guestId: null,
            startTime: '19:30:00',
            partySize: 4,
            status: ReservationStatus.CONFIRMED,
          }),
        })
      );
      expect(mailService.sendReservationConfirmation).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'carlos@example.com',
          customerName: 'Carlos Mendoza',
          restaurantName: 'La Trattoria',
        })
      );
      expect(result.endTime).toBe('21:00:00');
    });

    it('debe crear una reserva para Guest sin cuenta registrando fila en guests', async () => {
      setupOpenSlotTransaction(0, 20);
      txMock.guest.findFirst.mockResolvedValue(null);
      txMock.guest.create.mockResolvedValue({
        id: 'guest-1',
        fullName: 'Mariana Gómez',
        email: 'mariana@example.com',
        phone: '+584149876543',
      });
      txMock.reservation.create.mockResolvedValue({
        id: 'res-2',
        status: ReservationStatus.CONFIRMED,
        manageToken: 'tok_guest123',
        reservationDate: new Date('2026-11-25T00:00:00.000Z'),
        startTime: '19:30:00',
        partySize: 2,
      });

      const result = await service.createReservation({
        restaurantId: 'rest-1',
        reservationDate: '2026-11-25',
        startTime: '19:30:00',
        partySize: 2,
        guest: {
          fullName: 'Mariana Gómez',
          email: 'Mariana@example.com',
          phone: '+584149876543',
        },
      });

      expect(txMock.guest.create).toHaveBeenCalledWith({
        data: {
          fullName: 'Mariana Gómez',
          email: 'mariana@example.com',
          phone: '+584149876543',
        },
      });
      expect(result.status).toBe(ReservationStatusEnum.CONFIRMED);
    });

    it('debe lanzar ConflictException (409) si las reservas activas superan maxPaxPerSlot', async () => {
      setupOpenSlotTransaction(18, 20);

      await expect(
        service.createReservation(
          {
            restaurantId: 'rest-1',
            reservationDate: '2026-11-25',
            startTime: '19:30',
            partySize: 4,
          },
          'user-1'
        )
      ).rejects.toThrow(ConflictException);
    });

    it('debe lanzar BadRequestException si la hora está fuera de los turnos abiertos', async () => {
      setupOpenSlotTransaction(0, 20);

      await expect(
        service.createReservation(
          {
            restaurantId: 'rest-1',
            reservationDate: '2026-11-25',
            startTime: '16:00',
            partySize: 2,
          },
          'user-1'
        )
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('autogestión por token, historial y actualización de estado', () => {
    it('debe consultar por manageToken y cancelar cambiando solo el estado a CANCELLED', async () => {
      prisma.reservation.findUnique.mockResolvedValue({
        id: 'res-1',
        restaurantId: 'rest-1',
        partySize: 4,
        reservationDate: new Date('2026-11-25T00:00:00.000Z'),
        startTime: '19:30:00',
        status: ReservationStatus.CONFIRMED,
        manageToken: 'tok_abc',
        notes: null,
        restaurant: {
          id: 'rest-1',
          name: 'La Trattoria',
          slug: 'la-trattoria',
          address: 'Av. Principal 10',
        },
        user: { fullName: 'Carlos Mendoza', email: 'carlos@example.com', phone: null },
        guest: null,
      });

      const detail = await service.getReservationByManageToken('tok_abc');
      expect(detail.canCancel).toBe(true);
      expect(detail.endTime).toBe('21:00:00');

      const now = new Date('2026-11-24T10:00:00.000Z');
      prisma.reservation.update.mockResolvedValue({
        id: 'res-1',
        status: ReservationStatus.CANCELLED,
        updatedAt: now,
      });

      const cancelled = await service.cancelReservationByToken('tok_abc', {
        cancellationReason: 'Cambio de agenda',
      });

      expect(prisma.reservation.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'res-1' },
          data: expect.objectContaining({ status: ReservationStatus.CANCELLED }),
        })
      );
      expect(cancelled.status).toBe(ReservationStatusEnum.CANCELLED);
    });

    it('debe lanzar NotFoundException si el token no existe', async () => {
      prisma.reservation.findUnique.mockResolvedValue(null);
      await expect(service.getReservationByManageToken('tok_missing')).rejects.toThrow(
        NotFoundException
      );
    });

    it('debe listar historial consolidado de usuario y estampar attendedAt al marcar ATTENDED', async () => {
      prisma.reservation.findMany.mockResolvedValue([]);
      await service.getCustomerReservations('user-1');

      expect(prisma.reservation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { OR: [{ userId: 'user-1' }, { guest: { userId: 'user-1' } }] },
        })
      );

      prisma.reservation.findUnique.mockResolvedValue({
        id: 'res-1',
        restaurantId: 'rest-1',
        status: ReservationStatus.CONFIRMED,
      });
      prisma.reservation.update.mockResolvedValue({
        id: 'res-1',
        restaurantId: 'rest-1',
        tableId: null,
        userId: 'user-1',
        guestId: null,
        reservationDate: new Date('2026-11-25T00:00:00.000Z'),
        startTime: '19:30:00',
        partySize: 2,
        status: ReservationStatus.ATTENDED,
        manageToken: 'tok_1',
        notes: null,
        attendedAt: new Date(),
        createdAt: new Date(),
        restaurant: { id: 'rest-1', name: 'La Trattoria', slug: 'la-trattoria' },
        table: null,
        user: { fullName: 'Carlos Mendoza', email: 'carlos@example.com', phone: null },
        guest: null,
      });

      const updated = await service.updateReservationStatus(
        'rest-1',
        'res-1',
        ReservationStatusEnum.ATTENDED
      );

      expect(prisma.reservation.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ReservationStatus.ATTENDED,
            attendedAt: expect.any(Date),
          }),
        })
      );
      expect(reviewQueue.add).toHaveBeenCalledWith(
        SEND_REVIEW_INVITATION_JOB,
        {
          reservationId: 'res-1',
          restaurantId: 'rest-1',
          guestEmail: 'carlos@example.com',
          guestName: 'Carlos Mendoza',
        },
        { delay: REVIEW_INVITATION_DELAY_MS }
      );
      expect(updated.status).toBe(ReservationStatusEnum.ATTENDED);
    });
  });

  describe('lookupGuestReservationsByEmail', () => {
    it('debe retornar requiresLogin=true sin exponer reservas cuando el correo ya tiene cuenta registrada', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: 'user-registered-1' });

      const result = await service.lookupGuestReservationsByEmail('  Registrado@Example.com  ');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'registrado@example.com' },
        select: { id: true },
      });
      expect(prisma.reservation.findMany).not.toHaveBeenCalled();
      expect(result).toEqual({
        requiresLogin: true,
        message: 'Este correo ya tiene una cuenta registrada. Inicia sesión para ver tus reservas.',
        reservations: [],
      });
    });

    it('debe listar las reservas de invitado (userId null) cuando el correo no tiene cuenta', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      prisma.reservation.findMany.mockResolvedValue([
        {
          id: 'res-guest-1',
          restaurantId: 'rest-1',
          tableId: null,
          userId: null,
          guestId: 'guest-1',
          reservationDate: new Date('2026-12-05T00:00:00.000Z'),
          startTime: '20:00:00',
          partySize: 2,
          status: ReservationStatus.CONFIRMED,
          manageToken: 'tok_guest_1',
          notes: null,
          attendedAt: null,
          createdAt: new Date('2026-12-01T12:00:00.000Z'),
          restaurant: { id: 'rest-1', name: 'La Trattoria', slug: 'la-trattoria' },
          table: null,
          user: null,
          guest: { fullName: 'Laura Invitada', email: 'laura@example.com', phone: '+584141112233' },
        },
      ]);

      const result = await service.lookupGuestReservationsByEmail('  Laura@Example.com ');

      expect(prisma.reservation.findMany).toHaveBeenCalledWith({
        where: { userId: null, guest: { email: 'laura@example.com' } },
        include: { restaurant: true, table: true, user: true, guest: true },
        orderBy: [{ reservationDate: 'desc' }, { startTime: 'desc' }],
      });
      expect(result.requiresLogin).toBe(false);
      expect(result.reservations).toHaveLength(1);
      expect(result.reservations[0].manageToken).toBe('tok_guest_1');
    });
  });
});
