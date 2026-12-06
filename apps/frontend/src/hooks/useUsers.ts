import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  IUserListItem,
  CreateStaffInput,
  CreateAdminUserInput,
} from '@reservas/shared';
import { ApiRequestError } from '@/lib/api-error';

export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filters: { restaurantId?: string; role?: string; search?: string }) =>
    [...userKeys.lists(), filters] as const,
};

interface UseUsersFilters {
  restaurantId?: string;
  role?: string;
  search?: string;
}

async function throwApiError(res: Response, fallbackMessage: string): Promise<never> {
  const errorData = (await res.json().catch(() => ({}))) as {
    message?: string;
    code?: string;
  };
  const message =
    typeof errorData.message === 'string' && errorData.message.trim()
      ? errorData.message
      : fallbackMessage;
  const code = typeof errorData.code === 'string' ? errorData.code : undefined;

  throw new ApiRequestError(message, res.status, code);
}

export function useUsers(filters: UseUsersFilters = {}) {
  return useQuery<IUserListItem[]>({
    queryKey: userKeys.list(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.restaurantId) params.set('restaurantId', filters.restaurantId);
      if (filters.role) params.set('role', filters.role);
      if (filters.search) params.set('search', filters.search);

      const res = await fetch(`/api/users?${params.toString()}`);
      if (!res.ok) {
        await throwApiError(res, 'Error al cargar usuarios');
      }
      return res.json();
    },
    staleTime: 1000 * 30, // 30 segundos
  });
}

export function useCreateStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateStaffInput) => {
      const res = await fetch('/api/users/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        await throwApiError(res, 'Error al registrar miembro del personal');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}

export function useCreateAdminUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateAdminUserInput) => {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        await throwApiError(res, 'Error al crear usuario por Superadmin');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}

export function useToggleUserStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`/api/users/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });

      if (!res.ok) {
        await throwApiError(res, 'Error al cambiar estado del usuario');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}
