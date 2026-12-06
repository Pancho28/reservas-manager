import { NextRequest } from 'next/server';
import { getPublicApiHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  const token = encodeURIComponent(params.token);
  return forwardJsonRequest(getReservasGatewayUrl(`/api/v1/reservations/manage/${token}`), {
    method: 'GET',
    headers: getPublicApiHeaders(req),
    fallbackMessage: 'Reserva no encontrada',
  });
}
