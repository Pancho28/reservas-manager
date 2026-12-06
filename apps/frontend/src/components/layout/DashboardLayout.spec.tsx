import React from 'react';
import { render, screen } from '@testing-library/react';
import { DashboardLayout } from './DashboardLayout';
import { SystemRoleEnum, StaffRoleEnum } from '@reservas/shared';
import { useAuth } from '@/context/AuthContext';

jest.mock('next/navigation', () => ({
  usePathname: () => '/admin/usuarios',
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

const BASE_USER = {
  id: '7eacbc8b-aed2-4d50-abaa-fd97a710e2aa',
  email: 'peep@gmail.com',
  fullName: 'PEEP',
  systemRole: SystemRoleEnum.STAFF,
  staffAssignments: [
    {
      id: 'assign-1',
      restaurantId: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
      restaurantName: 'La Trattoria Bella Vista',
      staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
      isActive: true,
    },
  ],
};

function mockAuthContext(overrides?: Partial<{
  staffRole: StaffRoleEnum;
  isSuperadmin: boolean;
  isRestaurantAdmin: boolean;
  isFloorStaff: boolean;
}>) {
  const staffRole = overrides?.staffRole ?? StaffRoleEnum.RESTAURANT_ADMIN;
  (useAuth as jest.Mock).mockReturnValue({
    user: {
      ...BASE_USER,
      systemRole: overrides?.isSuperadmin ? SystemRoleEnum.SUPERADMIN : SystemRoleEnum.STAFF,
      staffAssignments: overrides?.isSuperadmin
        ? []
        : [{ ...BASE_USER.staffAssignments[0], staffRole }],
    },
    isSuperadmin: overrides?.isSuperadmin ?? false,
    isRestaurantAdmin: overrides?.isRestaurantAdmin ?? true,
    isFloorStaff: overrides?.isFloorStaff ?? false,
    activeRestaurantName: 'La Trattoria Bella Vista',
    logout: jest.fn(),
  });
}

describe('DashboardLayout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthContext();
  });

  it('debe mostrar el rol únicamente en la barra superior derecha y NO duplicarlo en la esquina inferior izquierda', () => {
    render(
      <DashboardLayout>
        <div>Contenido de prueba</div>
      </DashboardLayout>
    );

    const roleChips = screen.getAllByText('Administrador de Restaurante');
    expect(roleChips).toHaveLength(1);
  });

  it('debe mostrar "Mi Restaurante" al RESTAURANT_ADMIN y ocultar "Restaurantes & Ciudades"', () => {
    mockAuthContext({
      staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
      isRestaurantAdmin: true,
      isFloorStaff: false,
    });

    render(
      <DashboardLayout>
        <div>Contenido</div>
      </DashboardLayout>
    );

    expect(screen.getAllByText('Mi Restaurante').length).toBeGreaterThan(0);
    expect(screen.queryByText('Restaurantes & Ciudades')).not.toBeInTheDocument();
  });

  it.each([StaffRoleEnum.HOSTESS, StaffRoleEnum.WAITER, StaffRoleEnum.CASHIER])(
    'debe ocultar módulos administrativos de catálogo y local para personal de piso (%s)',
    (staffRole) => {
      mockAuthContext({
        staffRole,
        isRestaurantAdmin: false,
        isFloorStaff: true,
      });

      render(
        <DashboardLayout>
          <div>Contenido</div>
        </DashboardLayout>
      );

      expect(screen.getAllByText('Plano de Sala 2D').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Reservas del Turno').length).toBeGreaterThan(0);
      expect(screen.queryByText('Mi Restaurante')).not.toBeInTheDocument();
      expect(screen.queryByText('Restaurantes & Ciudades')).not.toBeInTheDocument();
      expect(screen.queryByText('Equipo del Local')).not.toBeInTheDocument();
    }
  );
});

