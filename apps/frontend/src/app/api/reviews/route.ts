import { NextRequest } from 'next/server';
import { getPublicApiHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

/**
 * Proxy BFF público para registrar reseñas multidimensionales verificadas.
 */
export async function POST(req: NextRequest) {
  const body = JSON.stringify(await req.json());
  return forwardJsonRequest(getReservasGatewayUrl('/api/v1/reviews'), {
    method: 'POST',
    headers: getPublicApiHeaders(req),
    body,
    fallbackMessage: 'Error al registrar tu reseña',
  });
}
