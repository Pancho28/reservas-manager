import { z } from 'zod';

const ratingDimensionSchema = (dimensionLabel: string) =>
  z.coerce
    .number()
    .int(`La calificación de ${dimensionLabel} debe ser un entero`)
    .min(1, `La calificación mínima de ${dimensionLabel} es 1`)
    .max(5, `La calificación máxima de ${dimensionLabel} es 5`);

export const createReviewSchema = z.object({
  reservationId: z.string().uuid('El ID de reserva debe ser un UUID válido'),
  manageToken: z
    .string()
    .trim()
    .min(8, 'El token de gestión es obligatorio')
    .max(64, 'Token de gestión inválido'),
  ratingFood: ratingDimensionSchema('comida'),
  ratingAmbiance: ratingDimensionSchema('ambiente'),
  ratingService: ratingDimensionSchema('servicio'),
  comment: z
    .string()
    .trim()
    .max(1000, 'El comentario no puede superar los 1000 caracteres')
    .optional(),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
