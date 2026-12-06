import { NextRequest } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

export async function GET(req: NextRequest) {
  const url = new URL(getReservasGatewayUrl('/api/v1/reservations/restaurant'));
  req.nextUrl.searchParams.forEach((value, key) => {
    if (value.trim()) url.searchParams.set(key, value);
  });

  return forwardJsonRequest(url.toString(), {
    method: 'GET',
    headers: getContextHeaders(req),
    fallbackMessage: 'Error al consultar el libro de reservas',
  });
}
