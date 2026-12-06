import { NextRequest, NextResponse } from 'next/server';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await req.json();
    const headers = getContextHeaders(req);

    const response = await fetch(getReservasGatewayUrl(`/api/v1/users/${id}/status`), {
      method: 'PATCH',
      headers,
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error(`[PATCH /api/users/${id}/status] Backend devolvió ${response.status}:`, data);
      return NextResponse.json(
        {
          statusCode: response.status,
          message: (data as Record<string, unknown>)?.message || 'Error al actualizar estado del usuario',
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    const err = error as Error;
    console.error(`[PATCH /api/users/${params.id}/status] Error de conexión:`, err.message);
    return NextResponse.json(
      { statusCode: 500, message: err.message || 'Error interno al actualizar estado' },
      { status: 500 }
    );
  }
}
