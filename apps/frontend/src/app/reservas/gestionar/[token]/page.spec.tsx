import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ReservationStatusEnum } from '@reservas/shared';
import ManageReservationPage from './page';
import {
  useCancelReservationByToken,
  useManageReservation,
} from '@/hooks/useReservations';
import { useSnackbar } from 'notistack';

jest.mock('next/navigation', () => ({
  useParams: () => ({ token: 'tok_live_123' }),
}));

jest.mock('@/hooks/useReservations', () => ({
  useManageReservation: jest.fn(),
  useCancelReservationByToken: jest.fn(),
}));

jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));

jest.mock('@/components/common/ThemeToggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

describe('ManageReservationPage (/reservas/gestionar/[token])', () => {
  const mockCancelMutateAsync = jest.fn();
  const mockEnqueueSnackbar = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useSnackbar as jest.Mock).mockReturnValue({ enqueueSnackbar: mockEnqueueSnackbar });
    (useCancelReservationByToken as jest.Mock).mockReturnValue({
      mutateAsync: mockCancelMutateAsync,
      isPending: false,
    });
  });

  it('debe mostrar el detalle de la reserva y permitir cancelarla por token', async () => {
    (useManageReservation as jest.Mock).mockReturnValue({
      data: {
        id: 'res-1',
        restaurant: {
          id: 'rest-1',
          name: 'La Trattoria Bella Vista',
          slug: 'la-trattoria-bella-vista',
          address: 'Av. Principal de Las Mercedes',
        },
        customerName: 'Mariana Gómez',
        partySize: 4,
        reservationDate: '2026-11-25',
        startTime: '19:30:00',
        endTime: '21:00:00',
        status: ReservationStatusEnum.CONFIRMED,
        notes: 'Mesa tranquila',
        canCancel: true,
      },
      isLoading: false,
      isError: false,
    });
    mockCancelMutateAsync.mockResolvedValue({
      id: 'res-1',
      status: ReservationStatusEnum.CANCELLED,
      updatedAt: '2026-11-24T12:00:00.000Z',
    });

    render(<ManageReservationPage />);

    expect(screen.getByText('La Trattoria Bella Vista')).toBeInTheDocument();
    expect(screen.getByText(/Mariana Gómez/i)).toBeInTheDocument();
    expect(screen.getByText(/Confirmada/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Motivo de cancelación/i), {
      target: { value: 'Cambio de horario' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Cancelar Reserva/i }));

    await waitFor(() => {
      expect(mockCancelMutateAsync).toHaveBeenCalledWith({
        token: 'tok_live_123',
        cancellationReason: 'Cambio de horario',
      });
    });

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Reserva cancelada correctamente', {
      variant: 'success',
    });
  });
});
