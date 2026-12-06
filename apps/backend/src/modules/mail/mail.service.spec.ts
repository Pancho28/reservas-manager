import { Test, TestingModule } from '@nestjs/testing';
import { MailService } from './mail.service';

describe('MailService', () => {
  let service: MailService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MailService],
    }).compile();

    service = module.get<MailService>(MailService);
  });

  it('debe procesar el envío de confirmación de reserva devolviendo sent: true', async () => {
    const result = await service.sendReservationConfirmation({
      to: 'mariana@example.com',
      customerName: 'Mariana Gómez',
      restaurantName: 'La Trattoria Bella Vista',
      reservationDate: '2026-11-25',
      startTime: '19:30:00',
      partySize: 4,
      manageUrl: 'http://localhost:3000/reservas/gestionar/tok_abc',
    });

    expect(result).toEqual({ sent: true });
  });

  it('debe enviar la invitación de evaluación post-visita devolviendo sent: true', async () => {
    const result = await service.sendReviewInvitation({
      to: 'mariana@example.com',
      customerName: 'Mariana Gómez',
      restaurantName: 'La Trattoria Bella Vista',
      reviewUrl: 'http://localhost:3000/resenas/evaluar/res-1?token=tok_abc',
    });

    expect(result).toEqual({ sent: true });
  });
});
