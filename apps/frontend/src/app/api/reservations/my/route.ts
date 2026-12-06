import { NextRequest } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

export async function GET(req: NextRequest) {
  return forwardJsonRequest(getReservasGatewayUrl('/api/v1/reservations/my'), {
    method: 'GET',
    headers: getContextHeaders(req),
    fallbackMessage: 'Error al consultar tus reservas',
  });
}
