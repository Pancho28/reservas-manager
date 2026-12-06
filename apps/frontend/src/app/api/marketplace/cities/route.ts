import { NextRequest, NextResponse } from 'next/server';
import { getPublicApiHeaders, getReservasGatewayUrl } from '@/lib/context-headers';

export async function GET(req: NextRequest) {
  try {
    const response = await fetch(getReservasGatewayUrl('/api/v1/marketplace/cities'), {
      method: 'GET',
      headers: getPublicApiHeaders(req),
      cache: 'no-store',
    });

    const data = await response.json().catch(() => []);
    if (!response.ok) {
      return NextResponse.json(
        { statusCode: response.status, message: 'Error al consultar ciudades' },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      { statusCode: 500, message: err.message || 'Error interno al consultar ciudades' },
      { status: 500 }
    );
  }
}
