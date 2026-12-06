import { Injectable, Logger } from '@nestjs/common';

export interface ISendReservationConfirmationPayload {
  to: string;
  customerName: string;
  restaurantName: string;
  reservationDate: string;
  startTime: string;
  partySize: number;
  manageUrl: string;
}

export interface ISendReviewInvitationPayload {
  to: string;
  customerName: string;
  restaurantName: string;
  reviewUrl: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendReservationConfirmation(
    payload: ISendReservationConfirmationPayload
  ): Promise<{ sent: boolean }> {
    this.logger.log(
      `Confirmación de reserva enviada a ${payload.to} para ${payload.restaurantName} (${payload.reservationDate} ${payload.startTime}, ${payload.partySize} pax). Gestión: ${payload.manageUrl}`
    );
    return { sent: true };
  }

  async sendReviewInvitation(
    payload: ISendReviewInvitationPayload
  ): Promise<{ sent: boolean }> {
    this.logger.log(
      `Invitación de reseña enviada a ${payload.to} (${payload.customerName}) tras visita a ${payload.restaurantName}. Enlace: ${payload.reviewUrl}`
    );
    return { sent: true };
  }
}
