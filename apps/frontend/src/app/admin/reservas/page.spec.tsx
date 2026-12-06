import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ReservationStatusEnum } from '@reservas/shared';
import AdminReservasPage from './page';
import {
  useRestaurantReservations,
  useUpdateReservationStatus,
} from '@/hooks/useReservations';
import { useSnackbar } from 'notistack';

jest.mock('@/components/layout/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/hooks/useReservations', () => ({
  useRestaurantReservations: jest.fn(),
  useUpdateReservationStatus: jest.fn(),
}));

jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));

describe('AdminReservasPage (/admin/reservas)', () => {
  const mockUpdateStatusMutateAsync = jest.fn();
  const mockEnqueueSnackbar = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useSnackbar as jest.Mock).mockReturnValue({ enqueueSnackbar: mockEnqueueSnackbar });
    (useUpdateReservationStatus as jest.Mock).mockReturnValue({
      mutateAsync: mockUpdateStatusMutateAsync,
      isPending: false,
    });
  });

  it('debe mostrar el libro de reservas y permitir hacer Check-in (ATTENDED)', async () => {
    (useRestaurantReservations as jest.Mock).mockReturnValue({
      data: [
        {
          id: 'res-1',
          restaurantId: 'rest-1',
          restaurantName: 'La Trattoria',
          userId: null,
          guestId: 'guest-1',
          customerName: 'Mariana Gómez',
          customerEmail: 'mariana@example.com',
          customerPhone: '+584149876543',
          reservationDate: '2026-11-25',
          startTime: '19:30:00',
          partySize: 4,
          status: ReservationStatusEnum.CONFIRMED,
          manageToken: 'tok_1',
          createdAt: '2026-11-15T12:00:00.000Z',
        },
      ],
      isLoading: false,
      isError: false,
    });
    mockUpdateStatusMutateAsync.mockResolvedValue({
      id: 'res-1',
      status: ReservationStatusEnum.ATTENDED,
    });

    render(<AdminReservasPage />);

    expect(screen.getByText('Mariana Gómez')).toBeInTheDocument();
    expect(screen.getByText('Invitado')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Check-in/i }));

    await waitFor(() => {
      expect(mockUpdateStatusMutateAsync).toHaveBeenCalledWith({
        id: 'res-1',
        status: ReservationStatusEnum.ATTENDED,
      });
    });

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
      'Estado de la reserva actualizado',
      { variant: 'success' }
    );
  });
});
