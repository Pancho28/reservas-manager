import { NextRequest, NextResponse } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { extractDuplicateEmailResponse } from '@/lib/api-error';

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const url = new URL(getReservasGatewayUrl('/api/v1/users'));
    searchParams.forEach((val, key) => url.searchParams.set(key, val));

    const headers = getContextHeaders(req);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown> | unknown[];

    if (!response.ok) {
      console.error(`[GET /api/users] Backend devolvió ${response.status}:`, data);
      const errorMessage =
        !Array.isArray(data) && typeof data?.message === 'string'
          ? data.message
          : `Error al consultar usuarios (HTTP ${response.status})`;

      return NextResponse.json(
        {
          statusCode: response.status,
          message: errorMessage,
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    const err = error as Error;
    console.error('[GET /api/users] Error de conexión con backend NestJS:', err.message);
    return NextResponse.json(
      { statusCode: 500, message: err.message || 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const headers = getContextHeaders(req);

    // Creación administrativa por Superadmin
    const response = await fetch(getReservasGatewayUrl('/api/v1/users/admin'), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;

    if (!response.ok) {
      console.error(`[POST /api/users] Backend devolvió ${response.status}:`, data);
      const duplicatePayload = extractDuplicateEmailResponse(response.status, data);
      if (duplicatePayload) {
        return NextResponse.json(duplicatePayload, { status: 409 });
      }

      const friendlyMessage =
        response.status === 400 && typeof data.message === 'string'
          ? data.message
          : 'No se pudo crear el usuario. Por favor verifique los datos ingresados.';

      return NextResponse.json(
        {
          statusCode: response.status,
          ...(typeof data.code === 'string' ? { code: data.code } : {}),
          message: friendlyMessage,
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    const err = error as Error;
    console.error('[POST /api/users] Error de conexión con backend NestJS:', err.message);
    return NextResponse.json(
      { statusCode: 500, message: err.message || 'Error interno al registrar usuario' },
      { status: 500 }
    );
  }
}
