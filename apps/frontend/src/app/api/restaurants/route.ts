import { NextRequest, NextResponse } from 'next/server';
import { IRestaurantListItem } from '@reservas/shared';
import { getContextHeaders, getReservasGatewayUrl } from '@/lib/context-headers';

const FALLBACK_RESTAURANTS: IRestaurantListItem[] = [
  {
    id: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
    name: 'La Trattoria Bella Vista',
    slug: 'la-trattoria-bella-vista',
    cityId: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
    cityName: 'Caracas',
    address: 'Av. Principal de Las Mercedes, Caracas',
    bannerUrl: null,
    avgRating: 4.85,
    totalReviews: 128,
    isActive: true,
  },
];

export async function GET(req: NextRequest) {
  try {
    const headers = getContextHeaders(req);

    const response = await fetch(getReservasGatewayUrl('/api/v1/restaurants'), {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    if (!response.ok) {
      // Intentar también endpoint marketplace por compatibilidad con la spec
      const marketplaceRes = await fetch(getReservasGatewayUrl('/api/v1/marketplace/restaurants'), {
        method: 'GET',
        headers,
        cache: 'no-store',
      });

      if (marketplaceRes.ok) {
        const marketplaceData = await marketplaceRes.json();
        const list = Array.isArray(marketplaceData) ? marketplaceData : marketplaceData.data || [];
        return NextResponse.json(list);
      }

      console.warn(`[GET /api/restaurants] Backend retornó ${response.status}. Usando fallback local.`);
      return NextResponse.json(FALLBACK_RESTAURANTS);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.warn(
      '[GET /api/restaurants] Backend no disponible. Usando fallback de resiliencia:',
      (error as Error).message
    );
    return NextResponse.json(FALLBACK_RESTAURANTS);
  }
}
