import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SlugAlreadyExistsException } from '../../common/exceptions/slug-already-exists.exception';

describe('RestaurantsService (Unit Tests)', () => {
  let service: RestaurantsService;
  let prismaService: {
    city: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    restaurant: {
      findMany: jest.Mock;
      count: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    prismaService = {
      city: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      restaurant: {
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RestaurantsService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
      ],
    }).compile();

    service = module.get<RestaurantsService>(RestaurantsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const sampleRestaurantRecord = {
    id: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
    cityId: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
    name: 'La Trattoria Bella Vista',
    slug: 'la-trattoria-bella-vista',
    description: 'Cocina italiana artesanal',
    address: 'Av. Principal de Las Mercedes, Caracas',
    bannerUrl: 'https://cdn.example.com/banner.jpg',
    maxPaxPerSlot: 25,
    avgRating: '4.85',
    totalReviews: 120,
    isActive: true,
    createdAt: new Date('2026-10-20T00:00:00.000Z'),
    city: {
      id: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
      name: 'Caracas',
      slug: 'caracas',
    },
  };

  describe('findAll', () => {
    it('debe retornar lista de restaurantes activos formateados correctamente', async () => {
      prismaService.restaurant.findMany.mockResolvedValue([sampleRestaurantRecord]);

      const result = await service.findAll();

      expect(prismaService.restaurant.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        include: { city: true },
        orderBy: { name: 'asc' },
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
        cityId: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
        cityName: 'Caracas',
        citySlug: 'caracas',
        name: 'La Trattoria Bella Vista',
        slug: 'la-trattoria-bella-vista',
        description: 'Cocina italiana artesanal',
        address: 'Av. Principal de Las Mercedes, Caracas',
        bannerUrl: 'https://cdn.example.com/banner.jpg',
        avgRating: 4.85,
        totalReviews: 120,
        isActive: true,
        maxPaxPerSlot: 25,
      });
    });

    it('debe retornar un arreglo vacío si no hay restaurantes activos', async () => {
      prismaService.restaurant.findMany.mockResolvedValue([]);
      const result = await service.findAll();
      expect(result).toEqual([]);
    });
  });

  describe('getMarketplaceCities', () => {
    it('debe retornar las ciudades activas con el conteo de restaurantes activos', async () => {
      prismaService.city.findMany.mockResolvedValue([
        {
          id: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
          name: 'Caracas',
          slug: 'caracas',
          country: 'Venezuela',
          timezone: 'America/Caracas',
          isActive: true,
          _count: { restaurants: 3 },
        },
      ]);

      const cities = await service.getMarketplaceCities();

      expect(prismaService.city.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        include: {
          _count: {
            select: {
              restaurants: { where: { isActive: true } },
            },
          },
        },
        orderBy: { name: 'asc' },
      });
      expect(cities).toEqual([
        {
          id: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
          name: 'Caracas',
          slug: 'caracas',
          country: 'Venezuela',
          timezone: 'America/Caracas',
          isActive: true,
          restaurantCount: 3,
        },
      ]);
    });
  });

  describe('findMarketplaceRestaurants', () => {
    it('debe filtrar por citySlug y search y devolver paginación en meta', async () => {
      prismaService.restaurant.findMany.mockResolvedValue([sampleRestaurantRecord]);
      prismaService.restaurant.count.mockResolvedValue(1);

      const response = await service.findMarketplaceRestaurants({
        citySlug: 'caracas',
        search: 'Trattoria',
        page: 2,
        limit: 6,
      });

      expect(prismaService.restaurant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            city: { isActive: true, slug: 'caracas' },
            OR: expect.any(Array),
          }),
          skip: 6,
          take: 6,
        })
      );
      expect(response.data).toHaveLength(1);
      expect(response.meta).toEqual({
        total: 1,
        page: 2,
        limit: 6,
        totalPages: 1,
      });
    });
  });

  describe('findPublicBySlug', () => {
    it('debe retornar el perfil detallado del restaurante con horarios y zonas', async () => {
      prismaService.restaurant.findFirst.mockResolvedValue({
        ...sampleRestaurantRecord,
        operatingHours: [
          {
            id: 'oh-1',
            restaurantId: sampleRestaurantRecord.id,
            dayOfWeek: 1,
            shiftName: 'Almuerzo',
            openTime: '12:00:00',
            closeTime: '16:00:00',
            slotDurationMinutes: 90,
            isClosed: false,
          },
        ],
        zones: [
          {
            id: 'zone-1',
            restaurantId: sampleRestaurantRecord.id,
            name: 'Terraza Exterior',
            displayOrder: 1,
          },
        ],
      });

      const detail = await service.findPublicBySlug('la-trattoria-bella-vista');

      expect(prismaService.restaurant.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            slug: 'la-trattoria-bella-vista',
            isActive: true,
            city: { isActive: true },
          },
        })
      );
      expect(detail.maxPaxPerSlot).toBe(25);
      expect(detail.operatingHours).toHaveLength(1);
      expect(detail.zones).toHaveLength(1);
    });

    it('debe lanzar NotFoundException si el restaurante no existe o está inactivo', async () => {
      prismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.findPublicBySlug('inexistente')).rejects.toThrow(
        NotFoundException
      );
    });
  });

  describe('Superadmin - Cities CRUD', () => {
    it('debe listar todas las ciudades para el administrador con conteo total de restaurantes', async () => {
      prismaService.city.findMany.mockResolvedValue([
        {
          id: 'city-1',
          name: 'Caracas',
          slug: 'caracas',
          country: 'Venezuela',
          timezone: 'America/Caracas',
          isActive: true,
          _count: { restaurants: 5 },
        },
      ]);

      const result = await service.findAllCitiesAdmin();
      expect(result).toHaveLength(1);
      expect(result[0].restaurantCount).toBe(5);
    });

    it('debe crear una ciudad normalizando su slug o lanzar SlugAlreadyExistsException si ya existe', async () => {
      prismaService.city.findUnique.mockResolvedValue({ id: 'existing' });

      await expect(
        service.createCity({
          name: 'Maracaibo',
          slug: 'maracaibo',
          country: 'Venezuela',
        })
      ).rejects.toThrow(SlugAlreadyExistsException);
    });

    it('debe actualizar el estado isActive de una ciudad', async () => {
      prismaService.city.findUnique.mockResolvedValue({ id: 'city-1', isActive: true });
      prismaService.city.update.mockResolvedValue({ id: 'city-1', isActive: false });

      const updated = await service.updateCityStatus('city-1', false);
      expect(updated.isActive).toBe(false);
      expect(prismaService.city.update).toHaveBeenCalledWith({
        where: { id: 'city-1' },
        data: { isActive: false },
      });
    });
  });

  describe('Superadmin - Restaurants CRUD', () => {
    it('debe listar restaurantes para admin incluyendo activos e inactivos', async () => {
      prismaService.restaurant.findMany.mockResolvedValue([sampleRestaurantRecord]);
      prismaService.restaurant.count.mockResolvedValue(1);

      const result = await service.findAllRestaurantsAdmin({});
      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
    });

    it('debe lanzar NotFoundException al crear si la ciudad no existe', async () => {
      prismaService.city.findUnique.mockResolvedValue(null);

      await expect(
        service.createRestaurant({
          cityId: 'non-existing-city',
          name: 'Nuevo Rest',
          address: 'Av Principal',
        })
      ).rejects.toThrow(NotFoundException);
    });

    it('debe actualizar el estado de un restaurante', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(sampleRestaurantRecord);
      prismaService.restaurant.update.mockResolvedValue({
        ...sampleRestaurantRecord,
        isActive: false,
      });

      const updated = await service.updateRestaurantStatus(sampleRestaurantRecord.id, false);
      expect(updated.isActive).toBe(false);
    });
  });

  describe('Restaurant Admin - Own Restaurant Profile (getOwnRestaurant & updateOwnRestaurant)', () => {
    it('debe retornar el perfil del restaurante asignado incluyendo maxPaxPerSlot', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(sampleRestaurantRecord);

      const result = await service.getOwnRestaurant(sampleRestaurantRecord.id);

      expect(prismaService.restaurant.findUnique).toHaveBeenCalledWith({
        where: { id: sampleRestaurantRecord.id },
        include: { city: true },
      });
      expect(result.id).toBe(sampleRestaurantRecord.id);
      expect(result.maxPaxPerSlot).toBe(25);
    });

    it('debe lanzar NotFoundException si el restaurante asignado no existe', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(null);

      await expect(service.getOwnRestaurant('missing-id')).rejects.toThrow(NotFoundException);
    });

    it('debe actualizar únicamente description, address, bannerUrl y maxPaxPerSlot del propio restaurante', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(sampleRestaurantRecord);
      prismaService.restaurant.update.mockResolvedValue({
        ...sampleRestaurantRecord,
        description: 'Nueva descripción',
        address: 'Nueva dirección 123',
        bannerUrl: 'https://cdn.example.com/new-banner.jpg',
        maxPaxPerSlot: 40,
      });

      const updated = await service.updateOwnRestaurant(sampleRestaurantRecord.id, {
        description: '  Nueva descripción  ',
        address: '  Nueva dirección 123  ',
        bannerUrl: '  https://cdn.example.com/new-banner.jpg  ',
        maxPaxPerSlot: 40,
      });

      expect(prismaService.restaurant.update).toHaveBeenCalledWith({
        where: { id: sampleRestaurantRecord.id },
        data: {
          description: 'Nueva descripción',
          address: 'Nueva dirección 123',
          bannerUrl: 'https://cdn.example.com/new-banner.jpg',
          maxPaxPerSlot: 40,
        },
        include: { city: true },
      });
      expect(updated.maxPaxPerSlot).toBe(40);
      expect(updated.bannerUrl).toBe('https://cdn.example.com/new-banner.jpg');
    });

    it('debe lanzar NotFoundException al actualizar si el restaurante asignado no existe', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(null);

      await expect(
        service.updateOwnRestaurant('missing-id', { maxPaxPerSlot: 30 })
      ).rejects.toThrow(NotFoundException);
    });
  });
});
