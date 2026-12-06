import { z } from 'zod';

const optionalSlug = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .refine((val) => !val || val.length >= 2, {
      message: 'El slug debe tener al menos 2 caracteres si se especifica',
    })
    .transform((val) => (val && val.length > 0 ? val : undefined));

const optionalBannerUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .refine((val) => !val || /^https?:\/\/.+/i.test(val) || val.length >= 2, {
    message: 'URL no válida',
  })
  .transform((val) => (val && val.length > 0 ? val : undefined));

const optionalDescription = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : undefined));

export const createCitySchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(100),
  slug: optionalSlug(120),
  country: z.string().trim().min(2, 'El país debe tener al menos 2 caracteres').max(100),
  timezone: z.string().trim().min(2).max(50).default('America/Caracas'),
});

export type CreateCityInput = z.infer<typeof createCitySchema>;

export const updateCitySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: optionalSlug(120),
  country: z.string().trim().min(2).max(100).optional(),
  timezone: z.string().trim().min(2).max(50).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateCityInput = z.infer<typeof updateCitySchema>;

export const createRestaurantSchema = z.object({
  cityId: z.string().uuid('Debe seleccionar una ciudad válida'),
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(150),
  slug: optionalSlug(180),
  description: optionalDescription,
  address: z.string().trim().min(3, 'La dirección debe tener al menos 3 caracteres').max(255),
  bannerUrl: optionalBannerUrl,
  maxPaxPerSlot: z.coerce.number().int().min(1, 'La capacidad por turno debe ser al menos 1').max(500).default(20),
});

export type CreateRestaurantInput = z.infer<typeof createRestaurantSchema>;

export const updateRestaurantSchema = z.object({
  cityId: z.string().uuid('Debe seleccionar una ciudad válida').optional(),
  name: z.string().trim().min(2).max(150).optional(),
  slug: optionalSlug(180),
  description: optionalDescription,
  address: z.string().trim().min(3).max(255).optional(),
  bannerUrl: optionalBannerUrl,
  maxPaxPerSlot: z.coerce.number().int().min(1).max(500).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateRestaurantInput = z.infer<typeof updateRestaurantSchema>;

export const updateOwnRestaurantSchema = z.object({
  description: optionalDescription,
  address: z.string().trim().min(3, 'La dirección debe tener al menos 3 caracteres').max(255).optional(),
  bannerUrl: optionalBannerUrl,
  maxPaxPerSlot: z.coerce
    .number()
    .int()
    .min(1, 'La capacidad por turno debe ser al menos 1')
    .max(500, 'La capacidad por turno no puede superar 500')
    .optional(),
});

export type UpdateOwnRestaurantInput = z.infer<typeof updateOwnRestaurantSchema>;

export const updateEntityStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'El estado isActive es obligatorio' }),
});

export type UpdateEntityStatusInput = z.infer<typeof updateEntityStatusSchema>;

