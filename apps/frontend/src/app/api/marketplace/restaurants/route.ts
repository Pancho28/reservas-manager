import { NextRequest, NextResponse } from 'next/server';
import { getPublicApiHeaders, getReservasGatewayUrl } from '@/lib/context-headers';

export async function GET(req: NextRequest) {
  try {
    const url = new URL(getReservasGatewayUrl('/api/v1/marketplace/restaurants'));
    req.nextUrl.searchParams.forEach((value, key) => {
      if (value.trim()) {
        url.searchParams.set(key, value);
      }
    });

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: getPublicApiHeaders(req),
      cache: 'no-store',
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(
        { statusCode: response.status, message: 'Error al consultar restaurantes' },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      { statusCode: 500, message: err.message || 'Error interno al consultar restaurantes' },
      { status: 500 }
    );
  }
}
