import { NextRequest, NextResponse } from 'next/server';
import { getPublicApiHeaders, getReservasGatewayUrl } from '@/lib/context-headers';

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const encodedSlug = encodeURIComponent(params.slug);
    const targetUrl = new URL(
      getReservasGatewayUrl(`/api/v1/marketplace/restaurants/${encodedSlug}/availability`)
    );

    const date = req.nextUrl.searchParams.get('date');
    const partySize = req.nextUrl.searchParams.get('partySize');
    if (date) targetUrl.searchParams.set('date', date);
    if (partySize) targetUrl.searchParams.set('partySize', partySize);

    const response = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: getPublicApiHeaders(req),
      cache: 'no-store',
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      return NextResponse.json(
        {
          statusCode: response.status,
          message:
            (typeof data.message === 'string' && data.message) ||
            'Error al consultar disponibilidad',
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      { statusCode: 500, message: err.message || 'Error interno al consultar disponibilidad' },
      { status: 500 }
    );
  }
}
