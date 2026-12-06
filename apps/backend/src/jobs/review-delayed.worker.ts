import { Injectable, Logger } from '@nestjs/common';
import { ReservationStatus } from '@prisma/client';
import { IReviewDispatchJobPayload } from '@reservas/shared';
import { MailService } from '../modules/mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReviewDelayedWorker {
  private readonly logger = new Logger(ReviewDelayedWorker.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService
  ) {}

  async process(job: { data: IReviewDispatchJobPayload }): Promise<{ dispatched: boolean }> {
    const { reservationId, guestEmail, guestName } = job.data;
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
      include: {
        review: { select: { id: true } },
        restaurant: { select: { name: true } },
      },
    });

    if (!reservation || reservation.status !== ReservationStatus.ATTENDED || reservation.review) {
      this.logger.debug(
        `Omitida invitación post-visita para reserva ${reservationId} (estado inválido o ya evaluada).`
      );
      return { dispatched: false };
    }

    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const reviewUrl = `${baseUrl}/resenas/evaluar/${reservation.id}?token=${reservation.manageToken}`;

    await this.mailService.sendReviewInvitation({
      to: guestEmail,
      customerName: guestName,
      restaurantName: reservation.restaurant.name,
      reviewUrl,
    });

    return { dispatched: true };
  }
}
