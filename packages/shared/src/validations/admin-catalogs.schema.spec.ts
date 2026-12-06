import {
  createCitySchema,
  updateCitySchema,
  createRestaurantSchema,
  updateRestaurantSchema,
  updateOwnRestaurantSchema,
  updateEntityStatusSchema,
  ERROR_CODES,
  SLUG_ALREADY_EXISTS_MESSAGE,
} from '../index.js';

describe('Admin Catalogs Schemas & Error Codes (SUPERADMIN)', () => {
  it('debe exponer SLUG_ALREADY_EXISTS y su mensaje descriptivo', () => {
    expect(ERROR_CODES.SLUG_ALREADY_EXISTS).toBe('SLUG_ALREADY_EXISTS');
    expect(SLUG_ALREADY_EXISTS_MESSAGE).toContain('slug o identificador único ya se encuentra registrado');
  });

  describe('createCitySchema & updateCitySchema', () => {
    it('debe validar y normalizar una ciudad válida', () => {
      const res = createCitySchema.safeParse({
        name: 'Maracaibo',
        slug: 'maracaibo-ve',
        country: 'Venezuela',
        timezone: 'America/Caracas',
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.name).toBe('Maracaibo');
        expect(res.data.slug).toBe('maracaibo-ve');
      }
    });

    it('debe rechazar una ciudad sin nombre o país', () => {
      expect(createCitySchema.safeParse({ name: '' }).success).toBe(false);
      expect(createCitySchema.safeParse({ name: 'Caracas', country: '' }).success).toBe(false);
    });

    it('debe aceptar actualización parcial en updateCitySchema', () => {
      const res = updateCitySchema.safeParse({ name: 'Caracas Distrito Capital' });
      expect(res.success).toBe(true);
    });
  });

  describe('createRestaurantSchema & updateRestaurantSchema', () => {
    const validRestaurant = {
      cityId: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
      name: 'Bistró Altamira',
      slug: 'bistro-altamira',
      description: 'Gastronomía de autor',
      address: 'Plaza Altamira, Caracas',
      bannerUrl: 'https://cdn.example.com/banner.jpg',
      maxPaxPerSlot: 30,
    };

    it('debe validar un restaurante válido', () => {
      const res = createRestaurantSchema.safeParse(validRestaurant);
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.maxPaxPerSlot).toBe(30);
      }
    });

    it('debe permitir campos opcionales como bannerUrl y slug con cadena vacia transformandolos a undefined', () => {
      const res = createRestaurantSchema.safeParse({
        cityId: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
        name: 'Bistró Altamira',
        address: 'Plaza Altamira, Caracas',
        slug: '',
        bannerUrl: '',
        description: '',
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.slug).toBeUndefined();
        expect(res.data.bannerUrl).toBeUndefined();
        expect(res.data.maxPaxPerSlot).toBe(20);
      }
    });

    it('debe exigir UUID válido para cityId y dirección mínima', () => {
      expect(createRestaurantSchema.safeParse({ ...validRestaurant, cityId: 'not-a-uuid' }).success).toBe(false);
      expect(createRestaurantSchema.safeParse({ ...validRestaurant, address: 'a' }).success).toBe(false);
    });

    it('debe permitir actualizar parcialmente en updateRestaurantSchema', () => {
      const res = updateRestaurantSchema.safeParse({ maxPaxPerSlot: 40 });
      expect(res.success).toBe(true);
    });
  });

  describe('updateOwnRestaurantSchema (RESTAURANT_ADMIN)', () => {
    it('debe validar actualización válida del propio local e ignorar campos restringidos', () => {
      const res = updateOwnRestaurantSchema.safeParse({
        description: 'Cocina de autor',
        address: 'Av. Francisco de Miranda, Caracas',
        bannerUrl: 'https://cdn.example.com/portada.jpg',
        maxPaxPerSlot: 45,
        slug: 'intento-cambio-slug',
        isActive: false,
      });

      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data).toEqual({
          description: 'Cocina de autor',
          address: 'Av. Francisco de Miranda, Caracas',
          bannerUrl: 'https://cdn.example.com/portada.jpg',
          maxPaxPerSlot: 45,
        });
      }
    });

    it('debe transformar cadenas vacías de description y bannerUrl a undefined', () => {
      const res = updateOwnRestaurantSchema.safeParse({
        description: '',
        bannerUrl: '',
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.description).toBeUndefined();
        expect(res.data.bannerUrl).toBeUndefined();
      }
    });

    it('debe rechazar dirección muy corta o maxPaxPerSlot fuera de rango', () => {
      expect(updateOwnRestaurantSchema.safeParse({ address: 'ab' }).success).toBe(false);
      expect(updateOwnRestaurantSchema.safeParse({ maxPaxPerSlot: 0 }).success).toBe(false);
      expect(updateOwnRestaurantSchema.safeParse({ maxPaxPerSlot: 501 }).success).toBe(false);
    });
  });

  describe('updateEntityStatusSchema', () => {
    it('debe validar booleano de estado isActive', () => {
      expect(updateEntityStatusSchema.safeParse({ isActive: false }).success).toBe(true);
      expect(updateEntityStatusSchema.safeParse({ isActive: 'no' }).success).toBe(false);
    });
  });
});

