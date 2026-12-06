import { z } from 'zod';
import { TableStatusEnum } from '../enums/table-status.enum.js';

const DATE_FORMAT_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const coordinateSchema = (axis: 'X' | 'Y') =>
  z.coerce
    .number()
    .int(`La coordenada ${axis} debe ser un número entero`)
    .min(0, `La coordenada ${axis} mínima es 0`)
    .max(1000, `La coordenada ${axis} máxima es 1000`);

export const createZoneSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'El nombre de la zona debe tener al menos 2 caracteres')
    .max(100, 'El nombre de la zona no puede superar los 100 caracteres'),
  displayOrder: z.coerce
    .number()
    .int('El orden de visualización debe ser un número entero')
    .min(0, 'El orden mínimo es 0')
    .max(100, 'El orden máximo es 100')
    .default(0),
});

export const updateZoneSchema = createZoneSchema.partial();

export const createTableSchema = z.object({
  zoneId: z.string().uuid('El identificador de zona debe ser un UUID válido'),
  identifier: z
    .string()
    .trim()
    .min(1, 'El identificador de mesa es obligatorio')
    .max(50, 'El identificador no puede superar los 50 caracteres'),
  capacity: z.coerce
    .number()
    .int('La capacidad debe ser un número entero')
    .min(1, 'La capacidad mínima es 1 comensal')
    .max(30, 'La capacidad máxima por mesa es 30 comensales'),
  gridX: coordinateSchema('X'),
  gridY: coordinateSchema('Y'),
});

export const updateTableSchema = createTableSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const updateTableStatusSchema = z.object({
  status: z.nativeEnum(TableStatusEnum, {
    errorMap: () => ({ message: 'Estado de mesa no válido' }),
  }),
});

export const checkInReservationSchema = z.object({
  tableId: z.string().uuid('El identificador de mesa debe ser un UUID válido').optional(),
});

export const floorLayoutQuerySchema = z.object({
  date: z
    .string()
    .regex(DATE_FORMAT_REGEX, 'El formato de fecha debe ser YYYY-MM-DD')
    .optional(),
  restaurantId: z.string().uuid('El ID del restaurante debe ser un UUID válido').optional(),
  includeInactive: z.preprocess(
    (val) => (val === undefined ? undefined : val === 'true' || val === true),
    z.boolean().optional(),
  ),
});

export type CreateZoneInput = z.infer<typeof createZoneSchema>;
export type UpdateZoneInput = z.infer<typeof updateZoneSchema>;
export type CreateTableInput = z.infer<typeof createTableSchema>;
export type UpdateTableInput = z.infer<typeof updateTableSchema>;
export type UpdateTableStatusInput = z.infer<typeof updateTableStatusSchema>;
export type CheckInReservationInput = z.infer<typeof checkInReservationSchema>;
export type FloorLayoutQueryInput = z.infer<typeof floorLayoutQuerySchema>;
