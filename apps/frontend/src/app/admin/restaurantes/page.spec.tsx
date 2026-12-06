import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import AdminRestaurantsPage from './page';
import {
  useAdminCities,
  useAdminRestaurants,
  useCreateCity,
  useUpdateCity,
  useToggleCityStatus,
  useCreateRestaurant,
  useUpdateRestaurant,
  useToggleRestaurantStatus,
} from '@/hooks/useRestaurants';
import { useAuth } from '@/context/AuthContext';

jest.mock('next/navigation', () => ({
  usePathname: () => '/admin/restaurantes',
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('@/hooks/useRestaurants');
jest.mock('@/context/AuthContext');
jest.mock('notistack', () => ({
  useSnackbar: () => ({ enqueueSnackbar: jest.fn() }),
}));

const mockUseCities = useAdminCities as jest.MockedFunction<typeof useAdminCities>;
const mockUseRestaurants = useAdminRestaurants as jest.MockedFunction<typeof useAdminRestaurants>;
const mockUseCreateCity = useCreateCity as jest.MockedFunction<typeof useCreateCity>;
const mockUseUpdateCity = useUpdateCity as jest.MockedFunction<typeof useUpdateCity>;
const mockUseToggleCityStatus = useToggleCityStatus as jest.MockedFunction<typeof useToggleCityStatus>;
const mockUseCreateRestaurant = useCreateRestaurant as jest.MockedFunction<typeof useCreateRestaurant>;
const mockUseUpdateRestaurant = useUpdateRestaurant as jest.MockedFunction<typeof useUpdateRestaurant>;
const mockUseToggleRestaurantStatus = useToggleRestaurantStatus as jest.MockedFunction<typeof useToggleRestaurantStatus>;
const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

function createMutationMock<T>(): T {
  return {
    mutateAsync: jest.fn(),
    isPending: false,
  } as unknown as T;
}

describe('AdminRestaurantsPage (/admin/restaurantes)', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockUseCreateCity.mockReturnValue(createMutationMock<ReturnType<typeof useCreateCity>>());
    mockUseUpdateCity.mockReturnValue(createMutationMock<ReturnType<typeof useUpdateCity>>());
    mockUseToggleCityStatus.mockReturnValue(createMutationMock<ReturnType<typeof useToggleCityStatus>>());
    mockUseCreateRestaurant.mockReturnValue(createMutationMock<ReturnType<typeof useCreateRestaurant>>());
    mockUseUpdateRestaurant.mockReturnValue(createMutationMock<ReturnType<typeof useUpdateRestaurant>>());
    mockUseToggleRestaurantStatus.mockReturnValue(createMutationMock<ReturnType<typeof useToggleRestaurantStatus>>());

    mockUseAuth.mockReturnValue({
      user: {
        id: 'admin-uuid',
        fullName: 'Super Admin',
        email: 'admin@reservas.com',
        systemRole: 'SUPERADMIN',
      },
      isSuperadmin: true,
      isRestaurantAdmin: false,
    } as unknown as ReturnType<typeof useAuth>);

    mockUseCities.mockReturnValue({
      data: [
        {
          id: 'city-1',
          name: 'Caracas',
          slug: 'caracas',
          country: 'Venezuela',
          timezone: 'America/Caracas',
          isActive: true,
          restaurantCount: 3,
        },
      ],
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useAdminCities>);

    mockUseRestaurants.mockReturnValue({
      data: {
        data: [
          {
            id: 'rest-1',
            cityId: 'city-1',
            cityName: 'Caracas',
            name: 'La Trattoria Bella Vista',
            slug: 'la-trattoria-bella-vista',
            address: 'Av. Principal de Las Mercedes',
            avgRating: 4.85,
            totalReviews: 120,
            isActive: true,
          },
        ],
        meta: {
          total: 1,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useAdminRestaurants>);
  });

  it('debe renderizar el título de gestión y las pestañas Restaurantes y Ciudades', () => {
    render(<AdminRestaurantsPage />);

    expect(screen.getByText(/Gestión de Restaurantes & Ciudades/i)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Restaurantes/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Ciudades/i })).toBeInTheDocument();
    expect(screen.getByText('La Trattoria Bella Vista')).toBeInTheDocument();
  });

  it('debe conmutar a la pestaña de Ciudades y listar las ciudades registradas', () => {
    render(<AdminRestaurantsPage />);

    const citiesTab = screen.getByRole('tab', { name: /Ciudades/i });
    fireEvent.click(citiesTab);

    expect(screen.getByText('Caracas')).toBeInTheDocument();
    expect(screen.getByText('Venezuela')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nueva Ciudad/i })).toBeInTheDocument();
  });
});

