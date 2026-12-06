import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SlugAlreadyExistsException } from '../../common/exceptions/slug-already-exists.exception';
import { CreateCityDto, UpdateCityDto } from './dto/city-admin.dto';
import {
  CreateRestaurantDto,
  GetAdminRestaurantsQueryDto,
  UpdateOwnRestaurantDto,
  UpdateRestaurantDto,
} from './dto/restaurant-admin.dto';
import {
  ICity,
  IMarketplaceRestaurantsResponse,
  IRestaurantDetail,
  IRestaurantListItem,
  MarketplaceRestaurantsQueryInput,
} from '@reservas/shared';

type RestaurantWithCity = Prisma.RestaurantGetPayload<{
  include: { city: true };
}>;

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-');
}

function normalizeNullableText(value?: string): string | null | undefined {
  if (value === undefined) return undefined;
  return value.trim() || null;
}

function mapRestaurantToListItem(record: RestaurantWithCity): IRestaurantListItem {
  return {
    id: record.id,
    cityId: record.cityId,
    cityName: record.city?.name,
    citySlug: record.city?.slug,
    name: record.name,
    slug: record.slug,
    description: record.description,
    address: record.address,
    bannerUrl: record.bannerUrl,
    avgRating: Number(record.avgRating),
    totalReviews: record.totalReviews,
    isActive: record.isActive,
    maxPaxPerSlot: record.maxPaxPerSlot,
  };
}

function buildMarketplaceRestaurantsWhere(
  query?: Partial<MarketplaceRestaurantsQueryInput>
): Prisma.RestaurantWhereInput {
  const normalizedCitySlug = query?.citySlug?.trim().toLowerCase();
  const normalizedSearch = query?.search?.trim();

  const where: Prisma.RestaurantWhereInput = {
    isActive: true,
    city: {
      isActive: true,
      ...(normalizedCitySlug ? { slug: normalizedCitySlug } : {}),
    },
  };

  if (normalizedSearch) {
    where.OR = [
      { name: { contains: normalizedSearch, mode: 'insensitive' } },
      { address: { contains: normalizedSearch, mode: 'insensitive' } },
      { description: { contains: normalizedSearch, mode: 'insensitive' } },
    ];
  }

  return where;
}

@Injectable()
export class RestaurantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<IRestaurantListItem[]> {
    const records = await this.prisma.restaurant.findMany({
      where: { isActive: true },
      include: { city: true },
      orderBy: { name: 'asc' },
    });

    return records.map(mapRestaurantToListItem);
  }

  async getMarketplaceCities(): Promise<ICity[]> {
    const cities = await this.prisma.city.findMany({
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

    return cities.map((city) => ({
      id: city.id,
      name: city.name,
      slug: city.slug,
      country: city.country,
      timezone: city.timezone,
      isActive: city.isActive,
      restaurantCount: city._count.restaurants,
    }));
  }

  async findMarketplaceRestaurants(
    query?: Partial<MarketplaceRestaurantsQueryInput>
  ): Promise<IMarketplaceRestaurantsResponse> {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query?.limit) || 12));
    const skip = (page - 1) * limit;
    const where = buildMarketplaceRestaurantsWhere(query);

    const [records, total] = await Promise.all([
      this.prisma.restaurant.findMany({
        where,
        include: { city: true },
        orderBy: [{ avgRating: 'desc' }, { name: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.restaurant.count({ where }),
    ]);

    return {
      data: records.map(mapRestaurantToListItem),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findPublicBySlug(slug: string): Promise<IRestaurantDetail> {
    const normalizedSlug = slug.trim().toLowerCase();
    const record = await this.prisma.restaurant.findFirst({
      where: {
        slug: normalizedSlug,
        isActive: true,
        city: { isActive: true },
      },
      include: {
        city: true,
        operatingHours: {
          orderBy: [{ dayOfWeek: 'asc' }, { openTime: 'asc' }],
        },
        zones: {
          orderBy: { displayOrder: 'asc' },
        },
      },
    });

    if (!record) {
      throw new NotFoundException(
        'El restaurante solicitado no existe o no se encuentra disponible.'
      );
    }

    return {
      ...mapRestaurantToListItem(record),
      maxPaxPerSlot: record.maxPaxPerSlot,
      operatingHours: record.operatingHours.map((oh) => ({
        id: oh.id,
        restaurantId: oh.restaurantId,
        dayOfWeek: oh.dayOfWeek,
        shiftName: oh.shiftName,
        openTime: oh.openTime,
        closeTime: oh.closeTime,
        slotDurationMinutes: oh.slotDurationMinutes,
        isClosed: oh.isClosed,
      })),
      zones: record.zones.map((zone) => ({
        id: zone.id,
        restaurantId: zone.restaurantId,
        name: zone.name,
        displayOrder: zone.displayOrder,
      })),
      createdAt: record.createdAt.toISOString(),
    };
  }

  // ==============================================================================
  // SUPERADMIN - CIUDADES
  // ==============================================================================

  async findAllCitiesAdmin(): Promise<ICity[]> {
    const cities = await this.prisma.city.findMany({
      include: {
        _count: {
          select: { restaurants: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    return cities.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      country: c.country,
      timezone: c.timezone,
      isActive: c.isActive,
      restaurantCount: c._count.restaurants,
      createdAt: c.createdAt ? c.createdAt.toISOString() : undefined,
    }));
  }

  async createCity(dto: CreateCityDto): Promise<ICity> {
    const slug = dto.slug?.trim() ? slugify(dto.slug) : slugify(dto.name);
    const existing = await this.prisma.city.findUnique({ where: { slug } });
    if (existing) {
      throw new SlugAlreadyExistsException(`El slug '${slug}' ya está registrado.`);
    }

    const city = await this.prisma.city.create({
      data: {
        name: dto.name.trim(),
        slug,
        country: dto.country.trim(),
        timezone: dto.timezone?.trim() || 'America/Caracas',
      },
    });

    return { ...city, restaurantCount: 0 };
  }

  async updateCity(id: string, dto: UpdateCityDto): Promise<ICity> {
    const city = await this.prisma.city.findUnique({ where: { id } });
    if (!city) throw new NotFoundException('La ciudad especificada no existe.');

    let slug = city.slug;
    if (dto.slug?.trim() || dto.name?.trim()) {
      slug = dto.slug?.trim() ? slugify(dto.slug) : slugify(dto.name || city.name);
      if (slug !== city.slug) {
        const existing = await this.prisma.city.findUnique({ where: { slug } });
        if (existing && existing.id !== id) {
          throw new SlugAlreadyExistsException(`El slug '${slug}' ya está registrado.`);
        }
      }
    }

    const updated = await this.prisma.city.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        slug,
        country: dto.country?.trim(),
        timezone: dto.timezone?.trim(),
      },
      include: {
        _count: { select: { restaurants: true } },
      },
    });

    return { ...updated, restaurantCount: updated._count.restaurants };
  }

  async updateCityStatus(id: string, isActive: boolean): Promise<ICity> {
    const city = await this.prisma.city.findUnique({ where: { id } });
    if (!city) throw new NotFoundException('La ciudad especificada no existe.');

    const updated = await this.prisma.city.update({
      where: { id },
      data: { isActive },
    });
    return updated;
  }

  // ==============================================================================
  // SUPERADMIN - RESTAURANTES
  // ==============================================================================

  async findAllRestaurantsAdmin(
    query?: GetAdminRestaurantsQueryDto
  ): Promise<IMarketplaceRestaurantsResponse> {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query?.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.RestaurantWhereInput = {};
    if (query?.cityId) where.cityId = query.cityId;
    if (query?.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { address: { contains: term, mode: 'insensitive' } },
        { slug: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [records, total] = await Promise.all([
      this.prisma.restaurant.findMany({
        where,
        include: { city: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.restaurant.count({ where }),
    ]);

    return {
      data: records.map(mapRestaurantToListItem),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async createRestaurant(dto: CreateRestaurantDto): Promise<IRestaurantListItem> {
    const city = await this.prisma.city.findUnique({ where: { id: dto.cityId } });
    if (!city) throw new NotFoundException('La ciudad especificada no existe.');

    const slug = dto.slug?.trim() ? slugify(dto.slug) : slugify(dto.name);
    const existing = await this.prisma.restaurant.findUnique({ where: { slug } });
    if (existing) {
      throw new SlugAlreadyExistsException(`El slug '${slug}' ya está registrado.`);
    }

    const record = await this.prisma.restaurant.create({
      data: {
        cityId: dto.cityId,
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim() || null,
        address: dto.address.trim(),
        bannerUrl: dto.bannerUrl?.trim() || null,
        maxPaxPerSlot: dto.maxPaxPerSlot || 20,
      },
      include: { city: true },
    });

    return mapRestaurantToListItem(record);
  }

  async updateRestaurant(id: string, dto: UpdateRestaurantDto): Promise<IRestaurantListItem> {
    const restaurant = await this.prisma.restaurant.findUnique({ where: { id } });
    if (!restaurant) throw new NotFoundException('El restaurante especificado no existe.');

    if (dto.cityId && dto.cityId !== restaurant.cityId) {
      const city = await this.prisma.city.findUnique({ where: { id: dto.cityId } });
      if (!city) throw new NotFoundException('La ciudad especificada no existe.');
    }

    let slug = restaurant.slug;
    if (dto.slug?.trim() || dto.name?.trim()) {
      slug = dto.slug?.trim() ? slugify(dto.slug) : slugify(dto.name || restaurant.name);
      if (slug !== restaurant.slug) {
        const existing = await this.prisma.restaurant.findUnique({ where: { slug } });
        if (existing && existing.id !== id) {
          throw new SlugAlreadyExistsException(`El slug '${slug}' ya está registrado.`);
        }
      }
    }

    const updated = await this.prisma.restaurant.update({
      where: { id },
      data: {
        cityId: dto.cityId,
        name: dto.name?.trim(),
        slug,
        description: normalizeNullableText(dto.description),
        address: dto.address?.trim(),
        bannerUrl: normalizeNullableText(dto.bannerUrl),
        maxPaxPerSlot: dto.maxPaxPerSlot,
      },
      include: { city: true },
    });

    return mapRestaurantToListItem(updated);
  }

  async updateRestaurantStatus(id: string, isActive: boolean): Promise<IRestaurantListItem> {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id },
      include: { city: true },
    });
    if (!restaurant) throw new NotFoundException('El restaurante especificado no existe.');

    const updated = await this.prisma.restaurant.update({
      where: { id },
      data: { isActive },
      include: { city: true },
    });

    return mapRestaurantToListItem(updated);
  }

  // ==============================================================================
  // RESTAURANT_ADMIN - PERFIL DE SU PROPIO LOCAL
  // ==============================================================================

  async getOwnRestaurant(restaurantId: string): Promise<IRestaurantListItem> {
    const record = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: { city: true },
    });

    if (!record) {
      throw new NotFoundException('El restaurante asignado no existe.');
    }

    return mapRestaurantToListItem(record);
  }

  async updateOwnRestaurant(
    restaurantId: string,
    dto: UpdateOwnRestaurantDto
  ): Promise<IRestaurantListItem> {
    const restaurant = await this.prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!restaurant) {
      throw new NotFoundException('El restaurante asignado no existe.');
    }

    const updated = await this.prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        description: normalizeNullableText(dto.description),
        address: dto.address?.trim(),
        bannerUrl: normalizeNullableText(dto.bannerUrl),
        maxPaxPerSlot: dto.maxPaxPerSlot,
      },
      include: { city: true },
    });

    return mapRestaurantToListItem(updated);
  }
}
