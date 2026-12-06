import { NextRequest } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

export async function POST(req: NextRequest) {
  const body = JSON.stringify(await req.json());
  return forwardJsonRequest(
    getReservasGatewayUrl(`/api/v1/floor-management/zones${req.nextUrl.search}`),
    {
      method: 'POST',
      headers: getContextHeaders(req),
      body,
      fallbackMessage: 'Error al crear la zona de sala',
    }
  );
}
