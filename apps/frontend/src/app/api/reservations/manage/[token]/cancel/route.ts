import { NextRequest } from 'next/server';
import { getPublicApiHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  const token = encodeURIComponent(params.token);
  const body = JSON.stringify(await req.json().catch(() => ({})));
  return forwardJsonRequest(getReservasGatewayUrl(`/api/v1/reservations/manage/${token}/cancel`), {
    method: 'PATCH',
    headers: getPublicApiHeaders(req),
    body,
    fallbackMessage: 'No se pudo cancelar la reserva',
  });
}
