import { z } from 'zod';

export const marketplaceRestaurantsQuerySchema = z.object({
  citySlug: z.string().trim().min(1).max(120).optional(),
  search: z.string().trim().max(150).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type MarketplaceRestaurantsQueryInput = z.infer<
  typeof marketplaceRestaurantsQuerySchema
>;

