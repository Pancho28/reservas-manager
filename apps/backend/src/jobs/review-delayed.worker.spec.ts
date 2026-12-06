import { Test, TestingModule } from '@nestjs/testing';
import { ReservationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../modules/mail/mail.service';
import { ReviewDelayedWorker } from './review-delayed.worker';

describe('ReviewDelayedWorker', () => {
  let worker: ReviewDelayedWorker;
  let prisma: { reservation: { findUnique: jest.Mock } };
  let mailService: { sendReviewInvitation: jest.Mock };

  const jobPayload = {
    reservationId: 'res-1',
    restaurantId: 'rest-1',
    guestEmail: 'mariana@example.com',
    guestName: 'Mariana Gómez',
  };

  beforeEach(async () => {
    prisma = { reservation: { findUnique: jest.fn() } };
    mailService = { sendReviewInvitation: jest.fn().mockResolvedValue({ sent: true }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewDelayedWorker,
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    worker = module.get<ReviewDelayedWorker>(ReviewDelayedWorker);
  });

  it('debe enviar la invitación de reseña cuando la reserva sigue en ATTENDED y sin reseña previa', async () => {
    prisma.reservation.findUnique.mockResolvedValue({
      id: 'res-1',
      status: ReservationStatus.ATTENDED,
      manageToken: 'tok_live_123',
      review: null,
      restaurant: { name: 'La Trattoria Bella Vista' },
    });

    const result = await worker.process({ data: jobPayload });

    expect(result).toEqual({ dispatched: true });
    expect(mailService.sendReviewInvitation).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'mariana@example.com',
        customerName: 'Mariana Gómez',
        restaurantName: 'La Trattoria Bella Vista',
        reviewUrl: expect.stringContaining('/resenas/evaluar/res-1?token=tok_live_123'),
      })
    );
  });

  it('no debe enviar invitación si la reserva fue corregida a CANCELLED o NO_SHOW o ya tiene reseña', async () => {
    prisma.reservation.findUnique.mockResolvedValueOnce({
      id: 'res-1',
      status: ReservationStatus.NO_SHOW,
      manageToken: 'tok_live_123',
      review: null,
      restaurant: { name: 'La Trattoria' },
    });

    const cancelledRes = await worker.process({ data: jobPayload });
    expect(cancelledRes).toEqual({ dispatched: false });
    expect(mailService.sendReviewInvitation).not.toHaveBeenCalled();

    prisma.reservation.findUnique.mockResolvedValueOnce({
      id: 'res-1',
      status: ReservationStatus.ATTENDED,
      manageToken: 'tok_live_123',
      review: { id: 'rev-1' },
      restaurant: { name: 'La Trattoria' },
    });

    const alreadyReviewed = await worker.process({ data: jobPayload });
    expect(alreadyReviewed).toEqual({ dispatched: false });
    expect(mailService.sendReviewInvitation).not.toHaveBeenCalled();
  });
});
