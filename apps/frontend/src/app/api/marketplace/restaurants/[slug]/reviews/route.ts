import { NextRequest } from 'next/server';
import { getPublicApiHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

/**
 * Proxy BFF público para consultar reseñas verificadas de un restaurante.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const encodedSlug = encodeURIComponent(params.slug);
  return forwardJsonRequest(
    getReservasGatewayUrl(`/api/v1/marketplace/restaurants/${encodedSlug}/reviews`),
    {
      method: 'GET',
      headers: getPublicApiHeaders(req),
      fallbackMessage: 'Error al cargar las reseñas del restaurante',
    }
  );
}
