import { NextRequest, NextResponse } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';
import { extractDuplicateEmailResponse } from '@/lib/api-error';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const headers = getContextHeaders(req);

    const response = await fetch(getReservasGatewayUrl('/api/v1/users/staff'), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;

    if (!response.ok) {
      console.error(`[POST /api/users/staff] Backend devolvió ${response.status}:`, data);
      const duplicatePayload = extractDuplicateEmailResponse(response.status, data);
      if (duplicatePayload) {
        return NextResponse.json(duplicatePayload, { status: 409 });
      }

      return NextResponse.json(
        {
          statusCode: response.status,
          ...(typeof data.code === 'string' ? { code: data.code } : {}),
          message:
            (typeof data.message === 'string' && data.message) ||
            'Error al crear personal de restaurante',
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    const err = error as Error;
    console.error('[POST /api/users/staff] Error de conexión con backend NestJS:', err.message);
    return NextResponse.json(
      { statusCode: 500, message: err.message || 'Error interno al registrar personal' },
      { status: 500 }
    );
  }
}
