import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreateCityInput,
  CreateRestaurantInput,
  ICity,
  IMarketplaceRestaurantsResponse,
  IRestaurantListItem,
  UpdateCityInput,
  UpdateOwnRestaurantInput,
  UpdateRestaurantInput,
} from '@reservas/shared';
import { ApiRequestError } from '@/lib/api-error';

export const restaurantKeys = {
  all: ['restaurants'] as const,
  lists: () => [...restaurantKeys.all, 'list'] as const,
  own: () => [...restaurantKeys.all, 'own'] as const,
  admin: (filters: { cityId?: string; search?: string; page?: number }) =>
    [...restaurantKeys.all, 'admin', filters] as const,
};

export const cityKeys = {
  all: ['cities'] as const,
  admin: () => [...cityKeys.all, 'admin'] as const,
};

export async function parseResponseOrThrow<T>(
  res: Response,
  fallbackMessage: string
): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = (typeof data?.message === 'string' && data.message) || fallbackMessage;
    throw new ApiRequestError(message, res.status, data?.code);
  }
  return data as T;
}

export function useRestaurants() {
  return useQuery<IRestaurantListItem[]>({
    queryKey: restaurantKeys.lists(),
    queryFn: async () => {
      const res = await fetch('/api/restaurants');
      const data = await parseResponseOrThrow<unknown>(res, 'Error al cargar lista de restaurantes');
      return Array.isArray(data) ? (data as IRestaurantListItem[]) : ((data as { data: IRestaurantListItem[] })?.data || []);
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useAdminCities() {
  return useQuery<ICity[]>({
    queryKey: cityKeys.admin(),
    queryFn: async () => {
      const res = await fetch('/api/admin/cities');
      return parseResponseOrThrow<ICity[]>(res, 'Error al cargar ciudades administrativas');
    },
    staleTime: 1000 * 60,
  });
}

export function useCreateCity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateCityInput) => {
      const res = await fetch('/api/admin/cities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseResponseOrThrow<ICity>(res, 'Error al crear ciudad');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cityKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'cities'] });
    },
  });
}

export function useUpdateCity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateCityInput }) => {
      const res = await fetch(`/api/admin/cities/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return parseResponseOrThrow<ICity>(res, 'Error al actualizar ciudad');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cityKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'cities'] });
    },
  });
}

export function useToggleCityStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`/api/admin/cities/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });
      return parseResponseOrThrow<ICity>(res, 'Error al cambiar estado de la ciudad');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cityKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'cities'] });
    },
  });
}

export function useAdminRestaurants(filters: { cityId?: string; search?: string; page?: number; limit?: number } = {}) {
  return useQuery<IMarketplaceRestaurantsResponse>({
    queryKey: restaurantKeys.admin(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.cityId) params.set('cityId', filters.cityId);
      if (filters.search?.trim()) params.set('search', filters.search.trim());
      if (filters.page) params.set('page', String(filters.page));
      if (filters.limit) params.set('limit', String(filters.limit));

      const res = await fetch(`/api/admin/restaurants?${params.toString()}`);
      return parseResponseOrThrow<IMarketplaceRestaurantsResponse>(res, 'Error al cargar restaurantes administrativos');
    },
    staleTime: 1000 * 30,
  });
}

export function useCreateRestaurant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateRestaurantInput) => {
      const res = await fetch('/api/admin/restaurants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseResponseOrThrow<IRestaurantListItem>(res, 'Error al crear restaurante');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: restaurantKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace'] });
    },
  });
}

export function useUpdateRestaurant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateRestaurantInput }) => {
      const res = await fetch(`/api/admin/restaurants/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return parseResponseOrThrow<IRestaurantListItem>(res, 'Error al actualizar restaurante');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: restaurantKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace'] });
    },
  });
}

export function useToggleRestaurantStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`/api/admin/restaurants/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });
      return parseResponseOrThrow<IRestaurantListItem>(res, 'Error al cambiar estado del restaurante');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: restaurantKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace'] });
    },
  });
}

export function useMyRestaurant() {
  return useQuery({
    queryKey: restaurantKeys.own(),
    queryFn: async () => {
      const res = await fetch('/api/restaurants/me', { cache: 'no-store' });
      return parseResponseOrThrow<IRestaurantListItem>(
        res,
        'Error al cargar el perfil de tu restaurante'
      );
    },
  });
}

export function useUpdateMyRestaurant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateOwnRestaurantInput) => {
      const res = await fetch('/api/restaurants/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseResponseOrThrow<IRestaurantListItem>(
        res,
        'Error al guardar los cambios del restaurante'
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: restaurantKeys.own() });
      queryClient.invalidateQueries({ queryKey: restaurantKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace'] });
    },
  });
}
