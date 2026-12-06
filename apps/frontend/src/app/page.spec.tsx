import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import HomePage from './page';
import { useAuth } from '@/context/AuthContext';

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/components/common/ThemeToggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

jest.mock('@/components/marketplace/MarketplaceCatalog', () => ({
  MarketplaceCatalog: () => <div data-testid="marketplace-catalog" />,
}));

describe('HomePage (/)', () => {
  beforeEach(() => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      logout: jest.fn(),
      isSuperadmin: false,
      isRestaurantAdmin: false,
      isFloorStaff: false,
    });
  });

  it('muestra encabezado comercial y footer estándar sin texto técnico ni roadmap de módulos', () => {
    render(<HomePage />);

    expect(
      screen.getByRole('heading', {
        name: /Descubre y reserva tu mesa en los mejores restaurantes/i,
      })
    ).toBeInTheDocument();
    expect(screen.getByTestId('marketplace-catalog')).toBeInTheDocument();
    expect(screen.getByText(/© 2026 ReservasManager/i)).toBeInTheDocument();

    expect(screen.queryByText(/SaaS Multi-tenant/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Módulo 2/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Pacing Engine/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Reservas en Tiempo Real/i)).not.toBeInTheDocument();
  });
});
