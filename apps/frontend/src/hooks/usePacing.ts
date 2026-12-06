import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  IOperatingHoursConfigResponse,
  UpsertOperatingHoursInput,
} from '@reservas/shared';
import { parseResponseOrThrow, restaurantKeys } from '@/hooks/useRestaurants';

export const pacingKeys = {
  all: ['pacing'] as const,
  own: () => [...pacingKeys.all, 'own'] as const,
};

export function useMyOperatingHours() {
  return useQuery<IOperatingHoursConfigResponse>({
    queryKey: pacingKeys.own(),
    queryFn: async () => {
      const res = await fetch('/api/restaurants/me/operating-hours', { cache: 'no-store' });
      return parseResponseOrThrow<IOperatingHoursConfigResponse>(
        res,
        'Error al cargar horarios y configuración de pacing'
      );
    },
  });
}

export function useUpdateMyOperatingHours() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpsertOperatingHoursInput) => {
      const res = await fetch('/api/restaurants/me/operating-hours', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseResponseOrThrow<IOperatingHoursConfigResponse>(
        res,
        'Error al guardar horarios y pacing'
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: pacingKeys.all });
      queryClient.invalidateQueries({ queryKey: restaurantKeys.own() });
      queryClient.invalidateQueries({ queryKey: ['marketplace'] });
    },
  });
}
