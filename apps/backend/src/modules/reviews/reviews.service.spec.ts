import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ReservationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ReviewsService } from './reviews.service';

interface MockTx {
  reservation: { findUnique: jest.Mock };
  restaurant: { findUniqueOrThrow: jest.Mock; update: jest.Mock };
  review: { create: jest.Mock };
}

describe('ReviewsService', () => {
  let service: ReviewsService;
  let txMock: MockTx;
  let prisma: {
    restaurant: { findFirst: jest.Mock; count: jest.Mock; findMany: jest.Mock };
    review: { findMany: jest.Mock; aggregate: jest.Mock };
    user: { count: jest.Mock };
    reservation: { groupBy: jest.Mock };
    $transaction: jest.Mock;
  };

  const reservationId = 'a1b2c3d4-e5f6-4a8b-9c0d-1e2f3a4b5c6d';
  const restaurantId = 'f5e9d381-8b01-441f-a2e1-4c5b6a789012';

  beforeEach(async () => {
    txMock = {
      reservation: { findUnique: jest.fn() },
      restaurant: { findUniqueOrThrow: jest.fn(), update: jest.fn() },
      review: { create: jest.fn() },
    };

    prisma = {
      restaurant: { findFirst: jest.fn(), count: jest.fn(), findMany: jest.fn() },
      review: { findMany: jest.fn(), aggregate: jest.fn() },
      user: { count: jest.fn() },
      reservation: { groupBy: jest.fn() },
      $transaction: jest.fn(async (cb: (tx: MockTx) => Promise<unknown>) => cb(txMock)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ReviewsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<ReviewsService>(ReviewsService);
  });

  it('debe crear una reseña y recalcular atómicamente totalReviews y avgRating del restaurante', async () => {
    txMock.reservation.findUnique.mockResolvedValue({
      id: reservationId,
      restaurantId,
      manageToken: 'tok_live_123',
      status: ReservationStatus.ATTENDED,
      review: null,
    });
    txMock.restaurant.findUniqueOrThrow.mockResolvedValue({
      id: restaurantId,
      totalReviews: 2,
      avgRating: 4.5,
    });
    const createdAt = new Date('2026-11-26T12:00:00.000Z');
    txMock.review.create.mockResolvedValue({
      id: 'rev-1',
      overallScore: 4.67,
      createdAt,
    });

    const result = await service.createReview({
      reservationId,
      manageToken: 'tok_live_123',
      ratingFood: 5,
      ratingAmbiance: 4,
      ratingService: 5,
      comment: 'Todo delicioso',
    });

    expect(result).toEqual({
      id: 'rev-1',
      overallScore: 4.67,
      createdAt: createdAt.toISOString(),
    });
    expect(txMock.restaurant.update).toHaveBeenCalledWith({
      where: { id: restaurantId },
      data: {
        totalReviews: 3,
        avgRating: 4.56,
      },
    });
  });

  it('debe redondear half-up sin truncamiento IEEE-754 al promediar 4.67 y 5.00 hacia 4.84', async () => {
    txMock.reservation.findUnique.mockResolvedValue({
      id: reservationId,
      restaurantId,
      manageToken: 'tok_live_123',
      status: ReservationStatus.ATTENDED,
      review: null,
    });
    txMock.restaurant.findUniqueOrThrow.mockResolvedValue({
      id: restaurantId,
      totalReviews: 1,
      avgRating: 4.67,
    });
    txMock.review.create.mockResolvedValue({
      id: 'rev-2',
      overallScore: 5,
      createdAt: new Date('2026-11-26T13:00:00.000Z'),
    });

    await service.createReview({
      reservationId,
      manageToken: 'tok_live_123',
      ratingFood: 5,
      ratingAmbiance: 5,
      ratingService: 5,
    });

    expect(txMock.restaurant.update).toHaveBeenCalledWith({
      where: { id: restaurantId },
      data: {
        totalReviews: 2,
        avgRating: 4.84,
      },
    });
  });

  it('debe rechazar reseñas con token inválido, reserva no atendida o reseña duplicada', async () => {
    txMock.reservation.findUnique.mockResolvedValueOnce({
      id: reservationId,
      manageToken: 'otro_token',
      status: ReservationStatus.ATTENDED,
      review: null,
    });
    await expect(
      service.createReview({
        reservationId,
        manageToken: 'tok_live_123',
        ratingFood: 5,
        ratingAmbiance: 5,
        ratingService: 5,
      })
    ).rejects.toThrow(ForbiddenException);

    txMock.reservation.findUnique.mockResolvedValueOnce({
      id: reservationId,
      manageToken: 'tok_live_123',
      status: ReservationStatus.CONFIRMED,
      review: null,
    });
    await expect(
      service.createReview({
        reservationId,
        manageToken: 'tok_live_123',
        ratingFood: 5,
        ratingAmbiance: 5,
        ratingService: 5,
      })
    ).rejects.toThrow(BadRequestException);

    txMock.reservation.findUnique.mockResolvedValueOnce({
      id: reservationId,
      manageToken: 'tok_live_123',
      status: ReservationStatus.ATTENDED,
      review: { id: 'existing-rev' },
    });
    await expect(
      service.createReview({
        reservationId,
        manageToken: 'tok_live_123',
        ratingFood: 5,
        ratingAmbiance: 5,
        ratingService: 5,
      })
    ).rejects.toThrow(ConflictException);
  });

  it('debe calcular el resumen de analítica SaaS agregando reservas y promedios', async () => {
    prisma.user.count.mockResolvedValue(25);
    prisma.restaurant.count.mockResolvedValue(4);
    prisma.reservation.groupBy.mockResolvedValue([
      { status: ReservationStatus.ATTENDED, _count: { _all: 8 } },
      { status: ReservationStatus.NO_SHOW, _count: { _all: 2 } },
      { status: ReservationStatus.CONFIRMED, _count: { _all: 5 } },
    ]);
    prisma.review.aggregate.mockResolvedValue({
      _count: { _all: 6 },
      _avg: { overallScore: 4.5, ratingFood: 4.7, ratingAmbiance: 4.4, ratingService: 4.4 },
    });
    prisma.restaurant.findMany.mockResolvedValue([
      {
        id: restaurantId,
        name: 'La Trattoria',
        slug: 'la-trattoria',
        avgRating: 4.8,
        totalReviews: 6,
        reservations: [
          { status: ReservationStatus.ATTENDED },
          { status: ReservationStatus.ATTENDED },
          { status: ReservationStatus.NO_SHOW },
        ],
      },
    ]);

    const summary = await service.getSaasAnalytics();

    expect(summary.totalUsers).toBe(25);
    expect(summary.totalReservations).toBe(15);
    expect(summary.reservationsByStatus.ATTENDED).toBe(8);
    expect(summary.attendanceRate).toBe(53.33);
    expect(summary.noShowRate).toBe(13.33);
    expect(summary.averageScores.overall).toBe(4.5);
    expect(summary.topRestaurants[0].totalReservations).toBe(3);
  });
});
