import { NextRequest } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

export async function GET(req: NextRequest) {
  return forwardJsonRequest(
    getReservasGatewayUrl(`/api/v1/floor-management/layout${req.nextUrl.search}`),
    {
      method: 'GET',
      headers: getContextHeaders(req),
      fallbackMessage: 'Error al consultar el plano de sala 2D',
    }
  );
}
