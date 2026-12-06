import { NextRequest } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { forwardJsonRequest } from '@/lib/bff-proxy';

/**
 * Proxy BFF privado para analítica global SaaS (restringido a SUPERADMIN).
 */
export async function GET(req: NextRequest) {
  return forwardJsonRequest(getReservasGatewayUrl('/api/v1/admin/analytics'), {
    method: 'GET',
    headers: getContextHeaders(req),
    fallbackMessage: 'Error al cargar las métricas globales del sistema',
  });
}
