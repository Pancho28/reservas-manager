import { useQuery } from '@tanstack/react-query';
import {
  ICity,
  IMarketplaceRestaurantsResponse,
  IRestaurantAvailabilityResponse,
  IRestaurantDetail,
} from '@reservas/shared';
import { ApiRequestError } from '@/lib/api-error';

export interface MarketplaceFilters {
  citySlug?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const marketplaceKeys = {
  all: ['marketplace'] as const,
  cities: () => [...marketplaceKeys.all, 'cities'] as const,
  restaurants: (filters: MarketplaceFilters) =>
    [...marketplaceKeys.all, 'restaurants', filters] as const,
  detail: (slug: string) => [...marketplaceKeys.all, 'detail', slug] as const,
  availability: (slug: string, date: string, partySize: number) =>
    [...marketplaceKeys.all, 'availability', slug, date, partySize] as const,
};

export function useMarketplaceCities() {
  return useQuery<ICity[]>({
    queryKey: marketplaceKeys.cities(),
    queryFn: async () => {
      const res = await fetch('/api/marketplace/cities');
      if (!res.ok) {
        throw new ApiRequestError('Error al cargar ciudades', res.status);
      }
      return res.json();
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useMarketplaceRestaurants(filters: MarketplaceFilters = {}) {
  return useQuery<IMarketplaceRestaurantsResponse>({
    queryKey: marketplaceKeys.restaurants(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.citySlug) params.set('citySlug', filters.citySlug);
      if (filters.search?.trim()) params.set('search', filters.search.trim());
      if (filters.page) params.set('page', String(filters.page));
      if (filters.limit) params.set('limit', String(filters.limit));

      const res = await fetch(`/api/marketplace/restaurants?${params.toString()}`);
      if (!res.ok) {
        throw new ApiRequestError('Error al cargar restaurantes', res.status);
      }
      return res.json();
    },
    staleTime: 1000 * 30,
  });
}

export function useRestaurantDetail(slug: string) {
  return useQuery<IRestaurantDetail>({
    queryKey: marketplaceKeys.detail(slug),
    queryFn: async () => {
      const res = await fetch(
        `/api/marketplace/restaurants/${encodeURIComponent(slug)}`
      );
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new ApiRequestError(
          errData.message || 'Restaurante no disponible',
          res.status
        );
      }
      return res.json();
    },
    enabled: Boolean(slug),
    staleTime: 1000 * 60,
  });
}

export function useRestaurantAvailability(slug: string, date: string, partySize: number) {
  return useQuery<IRestaurantAvailabilityResponse>({
    queryKey: marketplaceKeys.availability(slug, date, partySize),
    queryFn: async () => {
      const params = new URLSearchParams({
        date,
        partySize: String(partySize),
      });
      const res = await fetch(
        `/api/marketplace/restaurants/${encodeURIComponent(slug)}/availability?${params.toString()}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { message?: string };
        throw new ApiRequestError(
          errData.message || 'No se pudo consultar la disponibilidad',
          res.status
        );
      }
      return res.json();
    },
    enabled: Boolean(slug && date && partySize > 0),
    staleTime: 1000 * 15,
  });
}

