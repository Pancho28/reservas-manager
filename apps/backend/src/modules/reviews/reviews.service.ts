import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ReservationStatus } from '@prisma/client';
import {
  ICreateReviewResponse,
  IRestaurantReviewPublicItem,
  ISaasAnalyticsSummary,
  ISaasRestaurantMetricItem,
} from '@reservas/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReviewDto } from './dto/review.dto';

function roundTwoDecimals(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildStatusCounters(
  grouped: Array<{ status: ReservationStatus; _count: { _all: number } }>
): ISaasAnalyticsSummary['reservationsByStatus'] {
  const counters: ISaasAnalyticsSummary['reservationsByStatus'] = {
    PENDING: 0,
    CONFIRMED: 0,
    ATTENDED: 0,
    CANCELLED: 0,
    NO_SHOW: 0,
  };
  for (const row of grouped) {
    counters[row.status] = row._count._all;
  }
  return counters;
}

function mapRestaurantMetricItem(row: {
  id: string;
  name: string;
  slug: string;
  avgRating: unknown;
  totalReviews: number;
  reservations: Array<{ status: ReservationStatus }>;
}): ISaasRestaurantMetricItem {
  const totalReservations = row.reservations.length;
  const attendedReservations = row.reservations.filter(
    (r) => r.status === ReservationStatus.ATTENDED
  ).length;
  const noShowReservations = row.reservations.filter(
    (r) => r.status === ReservationStatus.NO_SHOW
  ).length;

  return {
    restaurantId: row.id,
    name: row.name,
    slug: row.slug,
    totalReservations,
    attendedReservations,
    noShowReservations,
    avgRating: Number(row.avgRating),
    totalReviews: row.totalReviews,
  };
}

function assertReviewEligibility(
  reservation: {
    id: string;
    restaurantId: string;
    manageToken: string;
    status: ReservationStatus;
    review: { id: string } | null;
  } | null,
  manageToken: string
): asserts reservation is {
  id: string;
  restaurantId: string;
  manageToken: string;
  status: ReservationStatus;
  review: null;
} {
  if (!reservation) {
    throw new NotFoundException('La reserva especificada no existe.');
  }
  if (reservation.manageToken !== manageToken) {
    throw new ForbiddenException('El token de gestión no coincide con esta reserva.');
  }
  if (reservation.status !== ReservationStatus.ATTENDED) {
    throw new BadRequestException(
      'Solo puedes enviar una reseña tras haber asistido a tu reserva.'
    );
  }
  if (reservation.review) {
    throw new ConflictException('Esta reserva ya cuenta con una reseña registrada.');
  }
}

function buildRatesAndScores(
  grouped: Array<{ status: ReservationStatus; _count: { _all: number } }>,
  reviewAvg: {
    overallScore: unknown;
    ratingFood: unknown;
    ratingAmbiance: unknown;
    ratingService: unknown;
  }
): Pick<
  ISaasAnalyticsSummary,
  'totalReservations' | 'reservationsByStatus' | 'attendanceRate' | 'noShowRate' | 'averageScores'
> {
  const reservationsByStatus = buildStatusCounters(grouped);
  const totalReservations = Object.values(reservationsByStatus).reduce((acc, n) => acc + n, 0);
  const calcRate = (count: number) =>
    totalReservations > 0 ? roundTwoDecimals((count / totalReservations) * 100) : 0;

  return {
    totalReservations,
    reservationsByStatus,
    attendanceRate: calcRate(reservationsByStatus.ATTENDED),
    noShowRate: calcRate(reservationsByStatus.NO_SHOW),
    averageScores: {
      overall: roundTwoDecimals(Number(reviewAvg.overallScore ?? 0)),
      food: roundTwoDecimals(Number(reviewAvg.ratingFood ?? 0)),
      ambiance: roundTwoDecimals(Number(reviewAvg.ratingAmbiance ?? 0)),
      service: roundTwoDecimals(Number(reviewAvg.ratingService ?? 0)),
    },
  };
}

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async createReview(dto: CreateReviewDto): Promise<ICreateReviewResponse> {
    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({
        where: { id: dto.reservationId },
        include: { review: { select: { id: true } } },
      });
      assertReviewEligibility(reservation, dto.manageToken);

      const overallScore = roundTwoDecimals(
        (dto.ratingFood + dto.ratingAmbiance + dto.ratingService) / 3
      );
      const created = await tx.review.create({
        data: {
          reservationId: reservation.id,
          restaurantId: reservation.restaurantId,
          ratingFood: dto.ratingFood,
          ratingAmbiance: dto.ratingAmbiance,
          ratingService: dto.ratingService,
          overallScore,
          comment: dto.comment?.trim() || null,
        },
      });

      await this.recalculateRestaurantRating(tx, reservation.restaurantId, overallScore);
      return {
        id: created.id,
        overallScore: Number(created.overallScore),
        createdAt: created.createdAt.toISOString(),
      };
    });
  }

  private async recalculateRestaurantRating(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    restaurantId: string,
    newScore: number
  ): Promise<void> {
    const restaurant = await tx.restaurant.findUniqueOrThrow({ where: { id: restaurantId } });
    const newTotal = restaurant.totalReviews + 1;
    const prevAvg = Number(restaurant.avgRating);
    const updatedAvg = roundTwoDecimals(((prevAvg * restaurant.totalReviews) + newScore) / newTotal);

    await tx.restaurant.update({
      where: { id: restaurantId },
      data: { totalReviews: newTotal, avgRating: updatedAvg },
    });
  }

  async getRestaurantPublicReviews(slug: string): Promise<IRestaurantReviewPublicItem[]> {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });
    if (!restaurant) {
      throw new NotFoundException('El restaurante solicitado no existe o no está activo.');
    }

    const rows = await this.prisma.review.findMany({
      where: { restaurantId: restaurant.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        reservation: {
          include: {
            user: { select: { fullName: true } },
            guest: { select: { fullName: true } },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      customerName:
        row.reservation.user?.fullName || row.reservation.guest?.fullName || 'Comensal verificado',
      ratingFood: row.ratingFood,
      ratingAmbiance: row.ratingAmbiance,
      ratingService: row.ratingService,
      overallScore: Number(row.overallScore),
      comment: row.comment,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async getSaasAnalytics(): Promise<ISaasAnalyticsSummary> {
    const [totalUsers, totalRestaurants, groupedStatus, reviewAgg, topRows] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.restaurant.count({ where: { isActive: true } }),
      this.prisma.reservation.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.review.aggregate({
        _count: { _all: true },
        _avg: { overallScore: true, ratingFood: true, ratingAmbiance: true, ratingService: true },
      }),
      this.prisma.restaurant.findMany({
        where: { isActive: true },
        orderBy: [{ totalReviews: 'desc' }, { avgRating: 'desc' }],
        take: 10,
        include: { reservations: { select: { status: true } } },
      }),
    ]);

    return {
      totalUsers,
      totalRestaurants,
      ...buildRatesAndScores(groupedStatus, reviewAgg._avg),
      totalReviews: reviewAgg._count._all,
      topRestaurants: topRows.map(mapRestaurantMetricItem),
    };
  }
}
