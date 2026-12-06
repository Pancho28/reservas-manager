import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreateReservationInput,
  ICancelReservationResponse,
  ICreateReservationResponse,
  IGuestReservationLookupResponse,
  IManageReservationDetail,
  IReservationDetail,
  ReservationStatusEnum,
} from '@reservas/shared';
import { parseResponseOrThrow } from '@/hooks/useRestaurants';

export const reservationKeys = {
  all: ['reservations'] as const,
  my: () => [...reservationKeys.all, 'my'] as const,
  manage: (token: string) => [...reservationKeys.all, 'manage', token] as const,
  restaurant: (filters: { date?: string; status?: string }) =>
    [...reservationKeys.all, 'restaurant', filters] as const,
};

export function useCreateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateReservationInput) => {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseResponseOrThrow<ICreateReservationResponse>(
        res,
        'No se pudo confirmar tu reserva'
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reservationKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace'] });
    },
  });
}

export function useMyReservations() {
  return useQuery<IReservationDetail[]>({
    queryKey: reservationKeys.my(),
    queryFn: async () => {
      const res = await fetch('/api/reservations/my', { cache: 'no-store' });
      return parseResponseOrThrow<IReservationDetail[]>(
        res,
        'Error al cargar tu historial de reservas'
      );
    },
  });
}

export function useManageReservation(token: string) {
  return useQuery<IManageReservationDetail>({
    queryKey: reservationKeys.manage(token),
    queryFn: async () => {
      const res = await fetch(`/api/reservations/manage/${encodeURIComponent(token)}`, {
        cache: 'no-store',
      });
      return parseResponseOrThrow<IManageReservationDetail>(
        res,
        'No se encontró la reserva solicitada'
      );
    },
    enabled: Boolean(token),
  });
}

export function useCancelReservationByToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      token,
      cancellationReason,
    }: {
      token: string;
      cancellationReason?: string;
    }) => {
      const res = await fetch(`/api/reservations/manage/${encodeURIComponent(token)}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cancellationReason }),
      });
      return parseResponseOrThrow<ICancelReservationResponse>(
        res,
        'No se pudo cancelar la reserva'
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reservationKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace'] });
    },
  });
}

export function useLookupGuestReservations() {
  return useMutation({
    mutationFn: async (payload: { email: string }) => {
      const res = await fetch('/api/reservations/manage/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseResponseOrThrow<IGuestReservationLookupResponse>(
        res,
        'No se pudo buscar tus reservas por correo'
      );
    },
  });
}

export function useRestaurantReservations(
  filters: { date?: string; status?: string } = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery<IReservationDetail[]>({
    queryKey: reservationKeys.restaurant(filters),
    enabled: options.enabled ?? true,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.date) params.set('date', filters.date);
      if (filters.status) params.set('status', filters.status);
      const query = params.toString();
      const res = await fetch(`/api/reservations/restaurant${query ? `?${query}` : ''}`, {
        cache: 'no-store',
      });
      return parseResponseOrThrow<IReservationDetail[]>(
        res,
        'Error al cargar el libro de reservas'
      );
    },
  });
}

export function useUpdateReservationStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ReservationStatusEnum }) => {
      const res = await fetch(`/api/reservations/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      return parseResponseOrThrow<IReservationDetail>(
        res,
        'No se pudo actualizar el estado de la reserva'
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reservationKeys.all });
      queryClient.invalidateQueries({ queryKey: ['marketplace'] });
    },
  });
}
