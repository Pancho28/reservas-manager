import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MarketplaceCatalog } from './MarketplaceCatalog';
import {
  useMarketplaceCities,
  useMarketplaceRestaurants,
} from '@/hooks/useMarketplace';

jest.mock('@/hooks/useMarketplace');

const mockUseCities = useMarketplaceCities as jest.MockedFunction<
  typeof useMarketplaceCities
>;
const mockUseRestaurants = useMarketplaceRestaurants as jest.MockedFunction<
  typeof useMarketplaceRestaurants
>;

describe('MarketplaceCatalog (Público y Comensal)', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockUseCities.mockReturnValue({
      data: [
        {
          id: 'city-1',
          name: 'Caracas',
          slug: 'caracas',
          country: 'Venezuela',
          timezone: 'America/Caracas',
          isActive: true,
          restaurantCount: 2,
        },
        {
          id: 'city-2',
          name: 'Valencia',
          slug: 'valencia',
          country: 'Venezuela',
          timezone: 'America/Caracas',
          isActive: true,
          restaurantCount: 1,
        },
      ],
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useMarketplaceCities>);

    mockUseRestaurants.mockReturnValue({
      data: {
        data: [
          {
            id: 'rest-1',
            cityId: 'city-1',
            cityName: 'Caracas',
            citySlug: 'caracas',
            name: 'La Trattoria Bella Vista',
            slug: 'la-trattoria-bella-vista',
            description: 'Cocina italiana artesanal con pastas frescas.',
            address: 'Av. Principal de Las Mercedes, Caracas',
            bannerUrl: null,
            avgRating: 4.85,
            totalReviews: 128,
            isActive: true,
          },
        ],
        meta: {
          total: 1,
          page: 1,
          limit: 12,
          totalPages: 1,
        },
      },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useMarketplaceRestaurants>);
  });

  it('debe mostrar los chips de ciudades con su conteo y las tarjetas de restaurantes con enlace al perfil', () => {
    render(<MarketplaceCatalog />);

    expect(screen.getByText(/Todas las ciudades/i)).toBeInTheDocument();
    expect(screen.getByText(/Caracas \(2\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Valencia \(1\)/i)).toBeInTheDocument();

    expect(screen.getByText('La Trattoria Bella Vista')).toBeInTheDocument();
    expect(
      screen.getByText('Av. Principal de Las Mercedes, Caracas')
    ).toBeInTheDocument();
    expect(screen.getByText(/4\.85/)).toBeInTheDocument();

    const profileLink = screen.getByRole('link', {
      name: /Ver Perfil y Horarios/i,
    });
    expect(profileLink).toHaveAttribute(
      'href',
      '/restaurantes/la-trattoria-bella-vista'
    );
  });

  it('debe invocar useMarketplaceRestaurants con citySlug al seleccionar una ciudad', () => {
    render(<MarketplaceCatalog />);

    fireEvent.click(screen.getByText(/Caracas \(2\)/i));

    expect(mockUseRestaurants).toHaveBeenLastCalledWith(
      expect.objectContaining({
        citySlug: 'caracas',
        page: 1,
      })
    );
  });
});

