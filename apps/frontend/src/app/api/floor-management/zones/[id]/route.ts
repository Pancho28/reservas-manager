import { NextRequest } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const id = encodeURIComponent(params.id);
  const body = JSON.stringify(await req.json());
  return forwardJsonRequest(
    getReservasGatewayUrl(`/api/v1/floor-management/zones/${id}${req.nextUrl.search}`),
    {
      method: 'PATCH',
      headers: getContextHeaders(req),
      body,
      fallbackMessage: 'Error al actualizar la zona de sala',
    }
  );
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const id = encodeURIComponent(params.id);
  return forwardJsonRequest(
    getReservasGatewayUrl(`/api/v1/floor-management/zones/${id}${req.nextUrl.search}`),
    {
      method: 'DELETE',
      headers: getContextHeaders(req),
      fallbackMessage: 'Error al eliminar la zona de sala',
    }
  );
}
