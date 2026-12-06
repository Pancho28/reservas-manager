import { NextRequest, NextResponse } from 'next/server';
import { getPublicApiHeaders, getReservasGatewayUrl } from '@/lib/context-headers';

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const encodedSlug = encodeURIComponent(params.slug);
    const response = await fetch(
      getReservasGatewayUrl(`/api/v1/marketplace/restaurants/${encodedSlug}`),
      {
        method: 'GET',
        headers: getPublicApiHeaders(req),
        cache: 'no-store',
      }
    );

    const data = (await response.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (!response.ok) {
      return NextResponse.json(
        {
          statusCode: response.status,
          message:
            (typeof data.message === 'string' && data.message) ||
            'Restaurante no encontrado',
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      {
        statusCode: 500,
        message: err.message || 'Error interno al consultar el restaurante',
      },
      { status: 500 }
    );
  }
}
