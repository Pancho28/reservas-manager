import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ReservationStatusEnum } from '@reservas/shared';
import BuscarReservasPage from './page';
import {
  useCancelReservationByToken,
  useLookupGuestReservations,
} from '@/hooks/useReservations';
import { useAuth } from '@/context/AuthContext';
import { useSnackbar } from 'notistack';

const mockPush = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/components/common/ThemeToggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

jest.mock('@/hooks/useReservations', () => ({
  useLookupGuestReservations: jest.fn(),
  useCancelReservationByToken: jest.fn(),
}));

jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));

describe('BuscarReservasPage (/reservas/buscar)', () => {
  const mockLookupMutateAsync = jest.fn();
  const mockCancelMutateAsync = jest.fn();
  const mockEnqueueSnackbar = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      logout: jest.fn(),
      isSuperadmin: false,
      isRestaurantAdmin: false,
      isFloorStaff: false,
    });
    (useSnackbar as jest.Mock).mockReturnValue({ enqueueSnackbar: mockEnqueueSnackbar });
    (useLookupGuestReservations as jest.Mock).mockReturnValue({
      mutateAsync: mockLookupMutateAsync,
      isPending: false,
    });
    (useCancelReservationByToken as jest.Mock).mockReturnValue({
      mutateAsync: mockCancelMutateAsync,
      isPending: false,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('notifica con warning en notistack y redirige automáticamente a /login cuando el correo ya tiene cuenta registrada', async () => {
    jest.useFakeTimers();
    mockLookupMutateAsync.mockResolvedValue({
      requiresLogin: true,
      message: 'Este correo ya tiene una cuenta registrada. Inicia sesión para ver tus reservas.',
      reservations: [],
    });

    render(<BuscarReservasPage />);

    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'cliente@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Buscar reservas/i }));

    await waitFor(() => {
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
        'Este correo ya tiene una cuenta registrada. Inicia sesión para ver tus reservas.',
        { variant: 'warning' }
      );
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(mockPush).toHaveBeenCalledWith('/login?returnUrl=/mis-reservas');
  });

  it('muestra ayuda de formato en el campo y notifica warning si el correo es inválido', async () => {
    render(<BuscarReservasPage />);

    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'correo-invalido' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Buscar reservas/i }));

    expect(await screen.findByText(/Debe ser un correo electrónico válido/i)).toBeInTheDocument();
    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Debe ser un correo electrónico válido', {
      variant: 'warning',
    });
    expect(mockLookupMutateAsync).not.toHaveBeenCalled();
  });

  it('muestra la lista temporal de reservas de invitado en formato dd/mm/yyyy y permite cancelar', async () => {
    mockLookupMutateAsync.mockResolvedValue({
      requiresLogin: false,
      reservations: [
        {
          id: 'res-guest-1',
          restaurantId: 'rest-1',
          restaurantName: 'La Trattoria Bella Vista',
          customerName: 'Laura Invitada',
          customerEmail: 'laura@example.com',
          reservationDate: '2026-12-05',
          startTime: '20:00:00',
          partySize: 2,
          status: ReservationStatusEnum.CONFIRMED,
          manageToken: 'tok_guest_1',
          createdAt: '2026-12-01T12:00:00.000Z',
        },
      ],
    });
    mockCancelMutateAsync.mockResolvedValue({
      id: 'res-guest-1',
      status: ReservationStatusEnum.CANCELLED,
    });

    render(<BuscarReservasPage />);

    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'laura@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Buscar reservas/i }));

    expect(await screen.findByText('La Trattoria Bella Vista')).toBeInTheDocument();
    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Se encontraron reservas asociadas a tu correo.', {
      variant: 'success',
    });
    expect(screen.getByText(/05\/12\/2026/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver detalle/i })).toHaveAttribute(
      'href',
      '/reservas/gestionar/tok_guest_1'
    );

    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));

    await waitFor(() => {
      expect(mockCancelMutateAsync).toHaveBeenCalledWith({ token: 'tok_guest_1' });
    });
    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Reserva cancelada correctamente', {
      variant: 'success',
    });
  });

  it('notifica warning con enlace al catálogo si no hay reservas para ese correo', async () => {
    mockLookupMutateAsync.mockResolvedValue({
      requiresLogin: false,
      reservations: [],
    });

    render(<BuscarReservasPage />);

    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'nuevo@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Buscar reservas/i }));

    expect(await screen.findByText(/No encontramos reservas como invitado/i)).toBeInTheDocument();
    expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
      'No encontramos reservas como invitado asociadas a ese correo.',
      { variant: 'warning' }
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: /Explorar Restaurantes/i }),
    ).toHaveAttribute('href', '/');
  });
});
