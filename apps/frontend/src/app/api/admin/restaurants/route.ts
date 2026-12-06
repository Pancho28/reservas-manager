import { NextRequest, NextResponse } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { ERROR_CODES, SLUG_ALREADY_EXISTS_MESSAGE } from '@reservas/shared';

export async function GET(req: NextRequest) {
  try {
    const url = new URL(getReservasGatewayUrl('/api/v1/restaurants/admin'));
    req.nextUrl.searchParams.forEach((val, key) => {
      if (val.trim()) url.searchParams.set(key, val);
    });

    const headers = getContextHeaders(req);
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(
        { statusCode: response.status, message: 'Error al consultar restaurantes administrativos' },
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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const headers = getContextHeaders(req);

    const response = await fetch(getReservasGatewayUrl('/api/v1/restaurants'), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;

    if (!response.ok) {
      const isDuplicate = response.status === 409 || data.code === ERROR_CODES.SLUG_ALREADY_EXISTS;
      if (isDuplicate) {
        return NextResponse.json(
          {
            statusCode: 409,
            code: ERROR_CODES.SLUG_ALREADY_EXISTS,
            message:
              typeof data.message === 'string' && data.message.trim()
                ? data.message
                : SLUG_ALREADY_EXISTS_MESSAGE,
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          statusCode: response.status,
          message:
            (typeof data.message === 'string' && data.message) ||
            'Error al crear restaurante',
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      { statusCode: 500, message: err.message || 'Error interno al registrar restaurante' },
      { status: 500 }
    );
  }
}

