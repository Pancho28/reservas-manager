import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SystemRoleEnum } from '@reservas/shared';
import { PublicNavbar } from './PublicNavbar';
import { useAuth } from '@/context/AuthContext';

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/components/common/ThemeToggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

describe('PublicNavbar', () => {
  const mockLogout = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renderiza logo enlazado a / y botones de acceso cuando no hay sesión', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      logout: mockLogout,
      isSuperadmin: false,
      isRestaurantAdmin: false,
      isFloorStaff: false,
    });

    render(<PublicNavbar activeRoute="home" />);

    const brandLink = screen.getByRole('link', { name: /ReservasManager/i });
    expect(brandLink).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /Buscar mi reserva/i })).toHaveAttribute('href', '/reservas/buscar');
    expect(screen.getByRole('link', { name: /Crear Cuenta/i })).toHaveAttribute('href', '/registro');
    expect(screen.getByRole('link', { name: /Iniciar Sesión/i })).toHaveAttribute('href', '/login');
  });

  it('en /mis-reservas muestra nombre de comensal, chip Comensal, link a / y botón Salir', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: {
        id: 'u-1',
        fullName: 'Valentina Ruiz',
        email: 'valentina@example.com',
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

    render(<PublicNavbar activeRoute="my-reservations" />);

    expect(screen.getByRole('link', { name: /ReservasManager/i })).toHaveAttribute('href', '/');
    expect(screen.getByText('Valentina Ruiz')).toBeInTheDocument();
    expect(screen.getByText('Comensal')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explorar Restaurantes/i })).toHaveAttribute('href', '/');

    fireEvent.click(screen.getByRole('button', { name: /Salir/i }));
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
});
