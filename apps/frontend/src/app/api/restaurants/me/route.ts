import { NextRequest, NextResponse } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';

async function proxyOwnRestaurantRequest(
  req: NextRequest,
  method: 'GET' | 'PATCH',
  fallbackMessage: string
): Promise<NextResponse> {
  try {
    const headers = getContextHeaders(req);
    const body = method === 'PATCH' ? JSON.stringify(await req.json()) : undefined;

    const response = await fetch(getReservasGatewayUrl('/api/v1/restaurants/me'), {
      method,
      headers,
      body,
      cache: 'no-store',
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      return NextResponse.json(
        {
          statusCode: response.status,
          message:
            (typeof data.message === 'string' && data.message.trim()) || fallbackMessage,
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      { statusCode: 500, message: err.message || fallbackMessage },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return proxyOwnRestaurantRequest(
    req,
    'GET',
    'Error al consultar la información de tu restaurante'
  );
}

export async function PATCH(req: NextRequest) {
  return proxyOwnRestaurantRequest(
    req,
    'PATCH',
    'Error al actualizar la información de tu restaurante'
  );
}
