import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getGatewayBaseUrl, getGatewayClientId } from '@/lib/context-headers';

export async function POST() {
  const cookieStore = cookies();
  const sessionToken = cookieStore.get('session_token')?.value;

  // Revocar sesión en el API Gateway para purgar el registro en Redis de inmediato
  if (sessionToken) {
    try {
      const response = await fetch(`${getGatewayBaseUrl()}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
          'X-Client-Id': getGatewayClientId(),
        },
      });

      if (!response.ok) {
        console.warn(`[POST /api/auth/logout] Gateway devolvió status ${response.status} al revocar sesión`);
      } else {
        console.log('[POST /api/auth/logout] Sesión revocada con éxito en Gateway y eliminada de Redis');
      }
    } catch (error) {
      console.error('[POST /api/auth/logout] Fallo de conexión con Gateway al revocar sesión:', (error as Error).message);
    }
  }

  // Garantizar limpieza de cookies de sesión en el navegador
  cookieStore.delete('session_token');
  cookieStore.delete('user_profile');

  return NextResponse.json({
    success: true,
    message: 'Sesión cerrada exitosamente',
  });
}
