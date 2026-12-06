import { z } from 'zod';
import { ReservationStatusEnum } from '../enums/reservation-status.enum.js';

const DATE_FORMAT_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_FORMAT_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

function normalizeStartTime(value: string): string {
  return value.length === 5 ? `${value}:00` : value;
}

export const reservationGuestSchema = z.object({
  fullName: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(150),
  email: z.string().trim().email('Debe ser un correo electrónico válido'),
  phone: z.string().trim().min(6, 'Teléfono no válido').max(30),
});

export const createReservationSchema = z.object({
  restaurantId: z.string().uuid('El ID del restaurante debe ser un UUID válido'),
  reservationDate: z.string().regex(DATE_FORMAT_REGEX, 'El formato de fecha debe ser YYYY-MM-DD'),
  startTime: z
    .string()
    .regex(TIME_FORMAT_REGEX, 'El formato de hora debe ser HH:mm o HH:mm:ss')
    .transform(normalizeStartTime),
  partySize: z.coerce
    .number()
    .int('La cantidad de comensales debe ser un número entero')
    .min(1, 'Debe haber al menos 1 comensal')
    .max(30, 'Máximo 30 comensales por reserva online'),
  guestName: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(150).optional(),
  guestEmail: z.string().trim().email('Debe ser un correo electrónico válido').optional(),
  guestPhone: z.string().trim().min(6, 'Teléfono no válido').max(30).optional(),
  guest: reservationGuestSchema.optional(),
  notes: z.string().trim().max(500, 'Las notas no pueden superar los 500 caracteres').optional(),
  specialRequests: z
    .string()
    .trim()
    .max(500, 'Las solicitudes especiales no pueden superar los 500 caracteres')
    .optional(),
});

export const cancelReservationSchema = z.object({
  cancellationReason: z
    .string()
    .trim()
    .max(300, 'El motivo de cancelación no puede superar los 300 caracteres')
    .optional(),
});

export const updateReservationStatusSchema = z.object({
  status: z.nativeEnum(ReservationStatusEnum, {
    errorMap: () => ({ message: 'Estado de reserva no válido' }),
  }),
});

export const restaurantReservationsQuerySchema = z.object({
  date: z.string().regex(DATE_FORMAT_REGEX, 'El formato de fecha debe ser YYYY-MM-DD').optional(),
  status: z
    .nativeEnum(ReservationStatusEnum, {
      errorMap: () => ({ message: 'Estado de reserva no válido' }),
    })
    .optional(),
});

export const guestLookupSchema = z.object({
  email: z.string().trim().email('Debe ser un correo electrónico válido'),
});

export type ReservationGuestInput = z.infer<typeof reservationGuestSchema>;
export type CreateReservationInput = z.infer<typeof createReservationSchema>;
export type CancelReservationInput = z.infer<typeof cancelReservationSchema>;
export type UpdateReservationStatusInput = z.infer<typeof updateReservationStatusSchema>;
export type RestaurantReservationsQueryInput = z.infer<typeof restaurantReservationsQuerySchema>;
export type GuestLookupInput = z.infer<typeof guestLookupSchema>;
