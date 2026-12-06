import { ReservationStatusEnum } from '../enums/reservation-status.enum';
import {
  cancelReservationSchema,
  createReservationSchema,
  guestLookupSchema,
  restaurantReservationsQuerySchema,
  updateReservationStatusSchema,
} from './reservation.schema';

describe('reservation.schema', () => {
  const VALID_RESTAURANT_ID = 'f5e9d381-8b01-441f-a2e1-4c5b6a789012';

  describe('createReservationSchema', () => {
    it('debe normalizar startTime a HH:mm:00 y aceptar datos de invitado en objeto guest', () => {
      const parsed = createReservationSchema.parse({
        restaurantId: VALID_RESTAURANT_ID,
        reservationDate: '2026-11-25',
        startTime: '19:30',
        partySize: '4',
        specialRequests: 'Mesa tranquila',
        guest: {
          fullName: 'Mariana Gómez',
          email: 'mariana.gomez@example.com',
          phone: '+584149876543',
        },
      });

      expect(parsed.startTime).toBe('19:30:00');
      expect(parsed.partySize).toBe(4);
      expect(parsed.guest?.fullName).toBe('Mariana Gómez');
    });

    it('debe aceptar campos planos heredados (guestName, guestEmail, guestPhone, notes)', () => {
      const parsed = createReservationSchema.parse({
        restaurantId: VALID_RESTAURANT_ID,
        reservationDate: '2026-11-25',
        startTime: '12:00:00',
        partySize: 2,
        guestName: 'Carlos Mendoza',
        guestEmail: 'carlos@example.com',
        guestPhone: '+584121234567',
        notes: 'Ventana',
      });

      expect(parsed.startTime).toBe('12:00:00');
      expect(parsed.guestName).toBe('Carlos Mendoza');
    });

    it('debe rechazar partySize fuera de rango o formatos de fecha/hora inválidos', () => {
      expect(() =>
        createReservationSchema.parse({
          restaurantId: VALID_RESTAURANT_ID,
          reservationDate: '25-11-2026',
          startTime: '19:30',
          partySize: 2,
        })
      ).toThrow();

      expect(() =>
        createReservationSchema.parse({
          restaurantId: VALID_RESTAURANT_ID,
          reservationDate: '2026-11-25',
          startTime: '25:99',
          partySize: 2,
        })
      ).toThrow();

      expect(() =>
        createReservationSchema.parse({
          restaurantId: VALID_RESTAURANT_ID,
          reservationDate: '2026-11-25',
          startTime: '19:30',
          partySize: 31,
        })
      ).toThrow();
    });
  });

  describe('cancelReservationSchema y updateReservationStatusSchema', () => {
    it('debe validar motivo opcional de cancelación y transiciones de estado válidas', () => {
      expect(
        cancelReservationSchema.parse({ cancellationReason: 'Cambio de planes' })
      ).toEqual({ cancellationReason: 'Cambio de planes' });

      expect(
        updateReservationStatusSchema.parse({ status: ReservationStatusEnum.ATTENDED })
      ).toEqual({ status: ReservationStatusEnum.ATTENDED });

      expect(() =>
        updateReservationStatusSchema.parse({ status: 'INVALID_STATUS' })
      ).toThrow();
    });

    it('debe validar filtros de consulta para el libro de reservas del restaurante', () => {
      const parsed = restaurantReservationsQuerySchema.parse({
        date: '2026-11-25',
        status: ReservationStatusEnum.CONFIRMED,
      });

      expect(parsed).toEqual({
        date: '2026-11-25',
        status: ReservationStatusEnum.CONFIRMED,
      });
    });
  });

  describe('guestLookupSchema', () => {
    it('debe normalizar con trim correos válidos y rechazar correos inválidos', () => {
      expect(guestLookupSchema.parse({ email: '  Invitado@Example.com  ' })).toEqual({
        email: 'Invitado@Example.com',
      });

      expect(() => guestLookupSchema.parse({ email: 'correo-invalido' })).toThrow();
    });
  });
});
