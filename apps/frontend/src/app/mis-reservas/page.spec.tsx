import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ReservationStatusEnum, SystemRoleEnum } from '@reservas/shared';
import MisReservasPage from './page';
import {
  useCancelReservationByToken,
  useMyReservations,
} from '@/hooks/useReservations';
import { useAuth } from '@/context/AuthContext';
import { useSnackbar } from 'notistack';

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/components/common/ThemeToggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

jest.mock('@/hooks/useReservations', () => ({
  useMyReservations: jest.fn(),
  useCancelReservationByToken: jest.fn(),
}));

jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));

describe('MisReservasPage (/mis-reservas)', () => {
  const mockCancelMutateAsync = jest.fn();
  const mockEnqueueSnackbar = jest.fn();
  const mockLogout = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({
      user: {
        id: 'cust-1',
        fullName: 'Carlos Mendoza',
        email: 'carlos@example.com',
        systemRole: SystemRoleEnum.CUSTOMER,
        staffAssignments: [],
      },
      isAuthenticated: true,
      isLoading: false,
      logout: mockLogout,
      isSuperadmin: false,
      isRestaurantAdmin: false,
      isFloorStaff: false,
    });
    (useSnackbar as jest.Mock).mockReturnValue({ enqueueSnackbar: mockEnqueueSnackbar });
    (useCancelReservationByToken as jest.Mock).mockReturnValue({
      mutateAsync: mockCancelMutateAsync,
      isPending: false,
    });
  });

  it('muestra navbar unificada sin menú lateral, lista reservas y permite cancelar', async () => {
    (useMyReservations as jest.Mock).mockReturnValue({
      data: [
        {
          id: 'res-1',
          restaurantId: 'rest-1',
          restaurantName: 'La Trattoria Bella Vista',
          restaurantSlug: 'la-trattoria-bella-vista',
          customerName: 'Carlos Mendoza',
          customerEmail: 'carlos@example.com',
          reservationDate: '2026-11-25',
          startTime: '19:30:00',
          partySize: 4,
          status: ReservationStatusEnum.CONFIRMED,
          manageToken: 'tok_my_1',
          createdAt: '2026-11-15T12:00:00.000Z',
        },
      ],
      isLoading: false,
      isError: false,
    });
    mockCancelMutateAsync.mockResolvedValue({
      id: 'res-1',
      status: ReservationStatusEnum.CANCELLED,
    });

    render(<MisReservasPage />);

    expect(screen.getByRole('link', { name: /ReservasManager/i })).toHaveAttribute('href', '/');
    expect(screen.getByText('Carlos Mendoza')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Salir/i })).toBeInTheDocument();
    expect(screen.getByText('La Trattoria Bella Vista')).toBeInTheDocument();
    expect(screen.getByText(/4 personas/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));

    await waitFor(() => {
      expect(mockCancelMutateAsync).toHaveBeenCalledWith({ token: 'tok_my_1' });
    });

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Reserva cancelada correctamente', {
      variant: 'success',
    });
  });
});
