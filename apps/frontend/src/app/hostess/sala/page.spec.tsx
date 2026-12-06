import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ReservationStatusEnum, StaffRoleEnum, SystemRoleEnum, TableStatusEnum } from '@reservas/shared';
import HostessSalaPage from './page';
import {
  useCheckInReservation,
  useFloorPlanLayout,
  useUpdateTableStatus,
} from '@/hooks/useFloorPlan';
import { useAuth } from '@/context/AuthContext';
import { useRestaurantReservations } from '@/hooks/useReservations';
import { useSnackbar } from 'notistack';

jest.mock('@/components/layout/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/hooks/useFloorPlan', () => ({
  useFloorPlanLayout: jest.fn(),
  useUpdateTableStatus: jest.fn(),
  useCheckInReservation: jest.fn(),
}));

jest.mock('@/hooks/useReservations', () => ({
  useRestaurantReservations: jest.fn(),
}));

jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));

describe('HostessSalaPage (/hostess/sala)', () => {
  const mockUpdateStatusMutateAsync = jest.fn();
  const mockCheckInMutateAsync = jest.fn();
  const mockEnqueueSnackbar = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({
      user: {
        id: 'u-hostess',
        email: 'hostess@example.com',
        fullName: 'Sofía Recepción',
        systemRole: SystemRoleEnum.STAFF,
        staffAssignments: [
          { restaurantId: 'rest-1', restaurantName: 'La Trattoria', staffRole: StaffRoleEnum.HOSTESS, isActive: true },
        ],
      },
      isLoading: false,
      isAuthenticated: true,
      isSuperadmin: false,
      isRestaurantAdmin: false,
      isHostess: true,
      isFloorStaff: true,
      logout: jest.fn(),
    });
    (useSnackbar as jest.Mock).mockReturnValue({ enqueueSnackbar: mockEnqueueSnackbar });
    (useUpdateTableStatus as jest.Mock).mockReturnValue({
      mutateAsync: mockUpdateStatusMutateAsync,
      isPending: false,
    });
    (useCheckInReservation as jest.Mock).mockReturnValue({
      mutateAsync: mockCheckInMutateAsync,
      isPending: false,
    });
    (useFloorPlanLayout as jest.Mock).mockReturnValue({
      data: {
        restaurantId: 'rest-1',
        date: '2026-11-20',
        zones: [
          {
            id: 'zone-1',
            restaurantId: 'rest-1',
            name: 'Terraza Exterior',
            displayOrder: 1,
            tables: [
              {
                id: 'table-1',
                restaurantId: 'rest-1',
                zoneId: 'zone-1',
                identifier: 'T1',
                capacity: 4,
                gridX: 150,
                gridY: 200,
                status: TableStatusEnum.AVAILABLE,
                isActive: true,
                currentReservation: null,
              },
              {
                id: 'table-2',
                restaurantId: 'rest-1',
                zoneId: 'zone-1',
                identifier: 'T2',
                capacity: 2,
                gridX: 400,
                gridY: 200,
                status: TableStatusEnum.OCCUPIED,
                isActive: true,
                currentReservation: {
                  id: 'res-1',
                  partySize: 2,
                  customerName: 'Mariana Gómez',
                  startTime: '19:30:00',
                  status: ReservationStatusEnum.ATTENDED,
                },
              },
            ],
          },
        ],
      },
      isLoading: false,
      isError: false,
    });
    (useRestaurantReservations as jest.Mock).mockReturnValue({
      data: [
        {
          id: 'res-2',
          restaurantId: 'rest-1',
          restaurantName: 'La Trattoria',
          customerName: 'Carlos Mendoza',
          customerEmail: 'carlos@example.com',
          reservationDate: '2026-11-20',
          startTime: '20:00:00',
          partySize: 3,
          status: ReservationStatusEnum.CONFIRMED,
          manageToken: 'tok-2',
          createdAt: '2026-11-20T10:00:00.000Z',
        },
      ],
      isLoading: false,
      isError: false,
    });
  });

  it('debe cambiar el estado rápido de una mesa seleccionada y hacer check-in a una reserva pendiente', async () => {
    mockUpdateStatusMutateAsync.mockResolvedValue({
      id: 'table-1',
      status: TableStatusEnum.CLEANING,
    });
    mockCheckInMutateAsync.mockResolvedValue({
      reservationId: 'res-2',
      status: ReservationStatusEnum.ATTENDED,
      tableId: 'table-1',
    });

    render(<HostessSalaPage />);

    expect(screen.getByText('Terraza Exterior')).toBeInTheDocument();
    expect(screen.getByText('Mariana Gómez')).toBeInTheDocument();
    expect(screen.getByText('Carlos Mendoza')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Mesa T1/i }));
    fireEvent.click(screen.getByRole('button', { name: /Limpiar/i }));

    await waitFor(() => {
      expect(mockUpdateStatusMutateAsync).toHaveBeenCalledWith({
        id: 'table-1',
        status: TableStatusEnum.CLEANING,
      });
    });

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Estado de mesa actualizado', {
      variant: 'success',
    });

    fireEvent.click(screen.getByRole('button', { name: /Sentar/i }));

    await waitFor(() => {
      expect(mockCheckInMutateAsync).toHaveBeenCalledWith({
        reservationId: 'res-2',
        tableId: 'table-1',
      });
    });

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Check-in completado en mesa', {
      variant: 'success',
    });
    expect(
      screen.queryByRole('link', { name: /Volver a Diseño de Sala/i })
    ).not.toBeInTheDocument();
  });

  it('debe mostrar el plano 2D en modo solo lectura para WAITER sin botones de estado ni check-in', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: {
        id: 'u-waiter',
        email: 'waiter@example.com',
        fullName: 'Carlos Camarero',
        systemRole: SystemRoleEnum.STAFF,
        staffAssignments: [
          {
            restaurantId: 'rest-1',
            restaurantName: 'La Trattoria',
            staffRole: StaffRoleEnum.WAITER,
            isActive: true,
          },
        ],
      },
      isLoading: false,
      isAuthenticated: true,
      isSuperadmin: false,
      isRestaurantAdmin: false,
      isHostess: false,
      isFloorStaff: true,
      logout: jest.fn(),
    });

    render(<HostessSalaPage />);

    expect(screen.getByText(/Solo lectura/i)).toBeInTheDocument();
    expect(screen.getByText('Terraza Exterior')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mesa T1/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mesa T2/i })).toBeInTheDocument();
    expect(useRestaurantReservations).toHaveBeenCalledWith(expect.any(Object), {
      enabled: false,
    });

    expect(screen.queryByText(/Reservas Entrantes/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Volver a Diseño de Sala/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sentar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Liberar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reservar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ocupar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Limpiar/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Mesa T2/i }));

    expect(screen.getByText('Mesa T2')).toBeInTheDocument();
    expect(screen.getByText(/Capacidad: 2 personas/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Mariana Gómez/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/19:30/i)).toBeInTheDocument();
    expect(
      screen.getByText(/comandas por mesa estará disponible próximamente/i)
    ).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Liberar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reservar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ocupar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Limpiar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sentar/i })).not.toBeInTheDocument();
  });

  it('debe mostrar el botón Volver a Diseño de Sala hacia /admin/sala cuando el usuario es RESTAURANT_ADMIN', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: {
        id: 'u-admin',
        email: 'admin@example.com',
        fullName: 'Lucía Administradora',
        systemRole: SystemRoleEnum.STAFF,
        staffAssignments: [
          {
            restaurantId: 'rest-1',
            restaurantName: 'La Trattoria',
            staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
            isActive: true,
          },
        ],
      },
      isLoading: false,
      isAuthenticated: true,
      isSuperadmin: false,
      isRestaurantAdmin: true,
      isHostess: false,
      isFloorStaff: false,
      logout: jest.fn(),
    });

    render(<HostessSalaPage />);

    const backLink = screen.getByRole('link', { name: /Volver a Diseño de Sala/i });
    expect(backLink).toHaveAttribute('href', '/admin/sala');
    expect(screen.getByText(/Reservas Entrantes/i)).toBeInTheDocument();
  });
});
