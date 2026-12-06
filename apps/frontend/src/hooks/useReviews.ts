import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ICreateReviewPayload,
  ICreateReviewResponse,
  IRestaurantReviewPublicItem,
  ISaasAnalyticsSummary,
} from '@reservas/shared';
import { ApiRequestError } from '@/lib/api-error';
import { marketplaceKeys } from './useMarketplace';

export const reviewKeys = {
  all: ['reviews'] as const,
  restaurant: (slug: string) => [...reviewKeys.all, 'restaurant', slug] as const,
  saasAnalytics: () => [...reviewKeys.all, 'saas-analytics'] as const,
};

async function requestReviewJson<T>(
  url: string,
  fallbackMessage: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, init);
  const payload = (await res.json().catch(() => ({}))) as {
    message?: unknown;
    code?: unknown;
  };
  if (!res.ok) {
    const message =
      typeof payload.message === 'string' && payload.message.trim()
        ? payload.message
        : fallbackMessage;
    const code = typeof payload.code === 'string' ? payload.code : undefined;
    throw new ApiRequestError(message, res.status, code);
  }
  return payload as T;
}

/**
 * Consulta las reseñas públicas verificadas de un restaurante por su slug.
 */
export function useRestaurantReviews(slug: string) {
  return useQuery<IRestaurantReviewPublicItem[]>({
    queryKey: reviewKeys.restaurant(slug),
    queryFn: () =>
      requestReviewJson<IRestaurantReviewPublicItem[]>(
        `/api/marketplace/restaurants/${encodeURIComponent(slug)}/reviews`,
        'Error al cargar las reseñas del restaurante'
      ),
    enabled: Boolean(slug),
    staleTime: 1000 * 60,
  });
}

/**
 * Envía una reseña multidimensional verificada usando reserva y manageToken.
 */
export function useCreateReview() {
  const queryClient = useQueryClient();
  return useMutation<ICreateReviewResponse, Error, ICreateReviewPayload>({
    mutationFn: (payload) =>
      requestReviewJson<ICreateReviewResponse>(
        '/api/reviews',
        'No se pudo enviar tu calificación',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
      void queryClient.invalidateQueries({ queryKey: marketplaceKeys.all });
    },
  });
}

/**
 * Consulta las métricas globales de plataforma para SUPERADMIN.
 */
export function useSaasAnalytics() {
  return useQuery<ISaasAnalyticsSummary>({
    queryKey: reviewKeys.saasAnalytics(),
    queryFn: () =>
      requestReviewJson<ISaasAnalyticsSummary>(
        '/api/admin/analytics',
        'Error al cargar métricas globales'
      ),
    staleTime: 1000 * 30,
  });
}
