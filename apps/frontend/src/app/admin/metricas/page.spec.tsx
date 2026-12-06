import React from 'react';
import { render, screen } from '@testing-library/react';
import AdminMetricsPage from './page';
import { useSaasAnalytics } from '@/hooks/useReviews';
import { useAuth } from '@/context/AuthContext';

jest.mock('next/navigation', () => ({
  usePathname: () => '/admin/metricas',
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('@/hooks/useReviews', () => ({
  useSaasAnalytics: jest.fn(),
}));
jest.mock('@/context/AuthContext');
jest.mock('notistack', () => ({
  useSnackbar: () => ({ enqueueSnackbar: jest.fn() }),
}));

const mockUseSaasAnalytics = useSaasAnalytics as jest.MockedFunction<typeof useSaasAnalytics>;
const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

describe('AdminMetricsPage (/admin/metricas)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: {
        id: 'admin-uuid',
        fullName: 'Super Admin',
        email: 'admin@reservas.com',
        systemRole: 'SUPERADMIN',
      },
      isSuperadmin: true,
      isRestaurantAdmin: false,
      logout: jest.fn(),
    } as unknown as ReturnType<typeof useAuth>);
  });

  it('debe renderizar KPIs globales, tasas de asistencia/no-show, promedios y ranking de restaurantes', () => {
    mockUseSaasAnalytics.mockReturnValue({
      data: {
        totalUsers: 42,
        totalRestaurants: 8,
        totalReservations: 310,
        reservationsByStatus: {
          PENDING: 20,
          CONFIRMED: 45,
          ATTENDED: 210,
          CANCELLED: 25,
          NO_SHOW: 10,
        },
        attendanceRate: 67.74,
        noShowRate: 3.23,
        totalReviews: 150,
        averageScores: {
          overall: 4.65,
          food: 4.78,
          ambiance: 4.52,
          service: 4.66,
        },
        topRestaurants: [
          {
            restaurantId: 'r-1',
            name: 'La Trattoria Bella Vista',
            slug: 'la-trattoria',
            totalReservations: 120,
            attendedReservations: 95,
            noShowReservations: 3,
            avgRating: 4.85,
            totalReviews: 64,
          },
        ],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useSaasAnalytics>);

    render(<AdminMetricsPage />);

    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByText('310')).toBeInTheDocument();
    expect(screen.getByText('67.74%')).toBeInTheDocument();
    expect(screen.getByText('3.23%')).toBeInTheDocument();
    expect(screen.getByText('4.65')).toBeInTheDocument();
    expect(screen.getByText('La Trattoria Bella Vista')).toBeInTheDocument();
  });

  it('debe mostrar alerta si falla la consulta de analítica global', () => {
    mockUseSaasAnalytics.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as unknown as ReturnType<typeof useSaasAnalytics>);

    render(<AdminMetricsPage />);

    expect(
      screen.getByText(/No fue posible cargar las métricas globales/i)
    ).toBeInTheDocument();
  });
});
