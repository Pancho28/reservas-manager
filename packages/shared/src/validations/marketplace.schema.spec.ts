import {
  marketplaceRestaurantsQuerySchema,
  IMarketplaceRestaurantsResponse,
} from '../index.js';

describe('Marketplace Validation Schemas (@reservas/shared)', () => {
  it('debe aplicar valores por defecto page=1 y limit=12 cuando no se envían', () => {
    const result = marketplaceRestaurantsQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        page: 1,
        limit: 12,
      });
    }
  });

  it('debe aceptar y transformar page y limit numéricos junto con citySlug y search', () => {
    const result = marketplaceRestaurantsQuerySchema.safeParse({
      citySlug: 'caracas',
      search: 'Trattoria',
      page: '2',
      limit: '6',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        citySlug: 'caracas',
        search: 'Trattoria',
        page: 2,
        limit: 6,
      });
    }
  });

  it('debe rechazar page menor a 1 o limit mayor a 50', () => {
    expect(marketplaceRestaurantsQuerySchema.safeParse({ page: 0 }).success).toBe(false);
    expect(marketplaceRestaurantsQuerySchema.safeParse({ limit: 100 }).success).toBe(false);
  });

  it('debe tipar correctamente IMarketplaceRestaurantsResponse con meta de paginación', () => {
    const sample: IMarketplaceRestaurantsResponse = {
      data: [],
      meta: {
        total: 0,
        page: 1,
        limit: 12,
        totalPages: 1,
      },
    };
    expect(sample.meta.totalPages).toBe(1);
  });
});

