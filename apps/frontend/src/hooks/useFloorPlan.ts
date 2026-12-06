import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreateTableInput,
  CreateZoneInput,
  ICheckInReservationPayload,
  ICheckInReservationResponse,
  IFloorPlanLayoutResponse,
  IRestaurantZone,
  ITable,
  TableStatusEnum,
  UpdateTableInput,
  UpdateZoneInput,
} from '@reservas/shared';
import { parseResponseOrThrow } from '@/hooks/useRestaurants';
import { reservationKeys } from '@/hooks/useReservations';

export interface FloorLayoutFilters {
  date?: string;
  includeInactive?: boolean;
  restaurantId?: string;
}

export const floorPlanKeys = {
  all: ['floor-management'] as const,
  layout: (filters: FloorLayoutFilters = {}) =>
    [...floorPlanKeys.all, 'layout', filters] as const,
};

function buildQuerySuffix(paramsObj: Record<string, string | boolean | undefined>): string {
  const params = new URLSearchParams();
  Object.entries(paramsObj).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  });
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

export function useFloorPlanLayout(filters: FloorLayoutFilters = {}) {
  return useQuery<IFloorPlanLayoutResponse>({
    queryKey: floorPlanKeys.layout(filters),
    queryFn: async () => {
      const qs = buildQuerySuffix({
        date: filters.date,
        includeInactive: filters.includeInactive ? 'true' : undefined,
        restaurantId: filters.restaurantId,
      });
      const res = await fetch(`/api/floor-management/layout${qs}`, { cache: 'no-store' });
      return parseResponseOrThrow<IFloorPlanLayoutResponse>(
        res,
        'Error al cargar el plano de sala 2D'
      );
    },
  });
}

export function useCreateZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      payload: CreateZoneInput & { restaurantId?: string }
    ) => {
      const { restaurantId, ...body } = payload;
      const qs = buildQuerySuffix({ restaurantId });
      const res = await fetch(`/api/floor-management/zones${qs}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return parseResponseOrThrow<IRestaurantZone>(res, 'No se pudo crear la zona');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
    },
  });
}

export function useUpdateZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      restaurantId,
      ...body
    }: UpdateZoneInput & { id: string; restaurantId?: string }) => {
      const qs = buildQuerySuffix({ restaurantId });
      const res = await fetch(`/api/floor-management/zones/${encodeURIComponent(id)}${qs}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return parseResponseOrThrow<IRestaurantZone>(res, 'No se pudo actualizar la zona');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
    },
  });
}

export function useDeleteZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, restaurantId }: { id: string; restaurantId?: string }) => {
      const qs = buildQuerySuffix({ restaurantId });
      const res = await fetch(`/api/floor-management/zones/${encodeURIComponent(id)}${qs}`, {
        method: 'DELETE',
      });
      return parseResponseOrThrow<{ deleted: true }>(res, 'No se pudo eliminar la zona');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
    },
  });
}

export function useCreateTable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      payload: CreateTableInput & { restaurantId?: string }
    ) => {
      const { restaurantId, ...body } = payload;
      const qs = buildQuerySuffix({ restaurantId });
      const res = await fetch(`/api/floor-management/tables${qs}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return parseResponseOrThrow<ITable>(res, 'No se pudo crear la mesa');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
    },
  });
}

export function applyUpdatedTablesToLayout(
  layout: IFloorPlanLayoutResponse | undefined,
  updatedTables: ITable[]
): IFloorPlanLayoutResponse | undefined {
  if (!layout || updatedTables.length === 0) return layout;
  const byId = new Map(updatedTables.map((table) => [table.id, table]));
  return {
    ...layout,
    zones: layout.zones.map((zone) => ({
      ...zone,
      tables: zone.tables.map((table) => {
        const updated = byId.get(table.id);
        if (!updated) return table;
        return {
          ...table,
          identifier: updated.identifier,
          capacity: updated.capacity,
          gridX: updated.gridX,
          gridY: updated.gridY,
          isActive: updated.isActive,
        };
      }),
    })),
  };
}

async function patchTableRequest({
  id,
  restaurantId,
  ...body
}: UpdateTableInput & { id: string; restaurantId?: string }): Promise<ITable> {
  const qs = buildQuerySuffix({ restaurantId });
  const res = await fetch(`/api/floor-management/tables/${encodeURIComponent(id)}${qs}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseResponseOrThrow<ITable>(res, 'No se pudo actualizar la mesa');
}

export function useUpdateTable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: patchTableRequest,
    onSuccess: (updatedTable) => {
      queryClient.setQueriesData<IFloorPlanLayoutResponse>(
        { queryKey: floorPlanKeys.all },
        (current) => applyUpdatedTablesToLayout(current, [updatedTable])
      );
      queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
    },
  });
}

export interface IBatchTablePositionItem {
  id: string;
  gridX: number;
  gridY: number;
  restaurantId?: string;
}

export function useBatchUpdateTablePositions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (items: IBatchTablePositionItem[]) => {
      await queryClient.cancelQueries({ queryKey: floorPlanKeys.all });
      return Promise.all(items.map((item) => patchTableRequest(item)));
    },
    onSuccess: (updatedTables) => {
      queryClient.setQueriesData<IFloorPlanLayoutResponse>(
        { queryKey: floorPlanKeys.all },
        (current) => applyUpdatedTablesToLayout(current, updatedTables)
      );
      queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
    },
  });
}

export function useUpdateTableStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
      restaurantId,
    }: {
      id: string;
      status: TableStatusEnum;
      restaurantId?: string;
    }) => {
      const qs = buildQuerySuffix({ restaurantId });
      const res = await fetch(`/api/floor-management/tables/${encodeURIComponent(id)}/status${qs}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      return parseResponseOrThrow<{ id: string; status: TableStatusEnum }>(
        res,
        'No se pudo actualizar el estado de la mesa'
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
    },
  });
}

export function useCheckInReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      reservationId,
      restaurantId,
      tableId,
    }: ICheckInReservationPayload & { reservationId: string; restaurantId?: string }) => {
      const qs = buildQuerySuffix({ restaurantId });
      const res = await fetch(
        `/api/floor-management/reservations/${encodeURIComponent(reservationId)}/check-in${qs}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...(tableId ? { tableId } : {}) }),
        }
      );
      return parseResponseOrThrow<ICheckInReservationResponse>(
        res,
        'No se pudo completar el check-in de la reserva'
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
      queryClient.invalidateQueries({ queryKey: reservationKeys.all });
    },
  });
}
