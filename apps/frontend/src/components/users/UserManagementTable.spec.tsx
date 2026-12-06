import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { UserManagementTable } from './UserManagementTable';
import { IUserListItem, SystemRoleEnum, StaffRoleEnum } from '@reservas/shared';

describe('UserManagementTable (Frontend Unit Tests)', () => {
  const mockUsers: IUserListItem[] = [
    {
      id: 'usr-1',
      fullName: 'Sofía Martínez',
      email: 'sofia@trattoria.com',
      phone: '+584129876543',
      systemRole: SystemRoleEnum.STAFF,
      staffRole: StaffRoleEnum.HOSTESS,
      restaurantId: 'rest-1',
      restaurantName: 'La Trattoria Bella Vista',
      isActive: true,
      createdAt: '2026-10-24T00:00:00.000Z',
    },
    {
      id: 'usr-2',
      fullName: 'Carlos Comensal',
      email: 'carlos@example.com',
      phone: null,
      systemRole: SystemRoleEnum.CUSTOMER,
      staffRole: null,
      restaurantId: null,
      restaurantName: null,
      isActive: false,
      createdAt: '2026-10-23T00:00:00.000Z',
    },
  ];

  it('debe renderizar el estado vacío cuando la lista de usuarios está vacía', () => {
    render(
      <UserManagementTable
        users={[]}
        isLoading={false}
        isSuperadmin={false}
        onToggleStatus={jest.fn()}
      />
    );

    expect(screen.getByText('No se encontraron usuarios')).toBeInTheDocument();
  });

  it('debe renderizar los usuarios y sus badges de roles correctamente', () => {
    render(
      <UserManagementTable
        users={mockUsers}
        isLoading={false}
        isSuperadmin={true}
        onToggleStatus={jest.fn()}
      />
    );

    expect(screen.getByText('Sofía Martínez')).toBeInTheDocument();
    expect(screen.getByText('sofia@trattoria.com')).toBeInTheDocument();
    expect(screen.getByText('RECEPCIONISTA')).toBeInTheDocument();

    expect(screen.getByText('Carlos Comensal')).toBeInTheDocument();
    expect(screen.getByText('COMENSAL')).toBeInTheDocument();
  });

  it('debe mostrar la columna Restaurante cuando es Superadmin', () => {
    render(
      <UserManagementTable
        users={mockUsers}
        isLoading={false}
        isSuperadmin={true}
        onToggleStatus={jest.fn()}
      />
    );

    expect(screen.getByText('Restaurante Asignado')).toBeInTheDocument();
    expect(screen.getByText('La Trattoria Bella Vista')).toBeInTheDocument();
  });

  it('debe ocultar la columna Restaurante cuando es Restaurant Admin', () => {
    render(
      <UserManagementTable
        users={mockUsers}
        isLoading={false}
        isSuperadmin={false}
        onToggleStatus={jest.fn()}
      />
    );

    expect(screen.queryByText('Restaurante Asignado')).not.toBeInTheDocument();
  });

  it('debe llamar a onToggleStatus al presionar el switch de estado', () => {
    const handleToggle = jest.fn();

    render(
      <UserManagementTable
        users={mockUsers}
        isLoading={false}
        isSuperadmin={false}
        onToggleStatus={handleToggle}
      />
    );

    const switches = screen.getAllByRole('checkbox');
    expect(switches.length).toBe(2);

    fireEvent.click(switches[0]);
    expect(handleToggle).toHaveBeenCalledWith('usr-1', true);
  });

  it('debe mostrar estado explícito de error con opción de reintentar cuando falla la consulta y NO mostrar lista vacía engañosa', () => {
    const handleRetry = jest.fn();

    render(
      <UserManagementTable
        users={[]}
        isLoading={false}
        isSuperadmin={true}
        onToggleStatus={jest.fn()}
        errorMessage="No se pudo cargar el directorio de usuarios"
        onRetry={handleRetry}
      />
    );

    expect(screen.queryByText('No se encontraron usuarios')).not.toBeInTheDocument();
    expect(screen.getByText('No se pudo cargar el directorio de usuarios')).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: /reintentar/i });
    fireEvent.click(retryBtn);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });
});
