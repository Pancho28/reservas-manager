import { NextRequest, NextResponse } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';

async function proxyOperatingHoursRequest(
  req: NextRequest,
  method: 'GET' | 'PUT',
  fallbackMessage: string
): Promise<NextResponse> {
  try {
    const headers = getContextHeaders(req);
    const body = method === 'PUT' ? JSON.stringify(await req.json()) : undefined;

    const response = await fetch(getReservasGatewayUrl('/api/v1/restaurants/me/operating-hours'), {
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
          message: (typeof data.message === 'string' && data.message.trim()) || fallbackMessage,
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
  return proxyOperatingHoursRequest(
    req,
    'GET',
    'Error al consultar horarios y pacing del restaurante'
  );
}

export async function PUT(req: NextRequest) {
  return proxyOperatingHoursRequest(
    req,
    'PUT',
    'Error al actualizar horarios y pacing del restaurante'
  );
}
