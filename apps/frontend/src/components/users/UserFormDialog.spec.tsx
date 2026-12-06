import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { UserFormDialog } from './UserFormDialog';
import { useRestaurants } from '@/hooks/useRestaurants';
import { useCreateStaff, useCreateAdminUser } from '@/hooks/useUsers';
import {
  EMAIL_ALREADY_EXISTS_MESSAGE,
  ERROR_CODES,
  IRestaurantListItem,
} from '@reservas/shared';

const mockEnqueueSnackbar = jest.fn();

jest.mock('notistack', () => ({
  useSnackbar: () => ({ enqueueSnackbar: mockEnqueueSnackbar }),
}));

jest.mock('@/hooks/useRestaurants');
jest.mock('@/hooks/useUsers');

const mockUseRestaurants = useRestaurants as jest.MockedFunction<typeof useRestaurants>;
const mockUseCreateStaff = useCreateStaff as jest.MockedFunction<typeof useCreateStaff>;
const mockUseCreateAdminUser = useCreateAdminUser as jest.MockedFunction<typeof useCreateAdminUser>;

function createDuplicateEmailError(): Error & { code: string; status: number } {
  const err = new Error(EMAIL_ALREADY_EXISTS_MESSAGE) as Error & {
    code: string;
    status: number;
  };
  err.code = ERROR_CODES.EMAIL_ALREADY_EXISTS;
  err.status = 409;
  return err;
}

describe('UserFormDialog', () => {
  const mockRestaurants: IRestaurantListItem[] = [
    {
      id: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
      name: 'La Trattoria Bella Vista',
      slug: 'la-trattoria-bella-vista',
      cityId: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
      cityName: 'Caracas',
      address: 'Av. Principal de Las Mercedes, Caracas',
      bannerUrl: null,
      avgRating: 4.85,
      totalReviews: 128,
      isActive: true,
    },
    {
      id: 'a2b3c4d5-e6f7-4890-abcd-123456789012',
      name: 'Bistró Gourmet Altamira',
      slug: 'bistro-gourmet-altamira',
      cityId: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
      cityName: 'Caracas',
      address: 'Plaza Altamira, Caracas',
      bannerUrl: null,
      avgRating: 4.9,
      totalReviews: 85,
      isActive: true,
    },
  ];

  const mockMutateAdminAsync = jest.fn();
  const mockMutateStaffAsync = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});

    mockUseRestaurants.mockReturnValue({
      data: mockRestaurants,
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useRestaurants>);

    mockUseCreateStaff.mockReturnValue({
      mutateAsync: mockMutateStaffAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useCreateStaff>);

    mockUseCreateAdminUser.mockReturnValue({
      mutateAsync: mockMutateAdminAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useCreateAdminUser>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('debe mostrar un selector dropdown de restaurantes y NO un input manual de texto con placeholder de UUID', () => {
    render(<UserFormDialog open={true} onClose={jest.fn()} isSuperadmin={true} />);

    expect(screen.getByLabelText(/Restaurante Asignado/i)).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/e\.g\. c1f7a290/i)).not.toBeInTheDocument();
  });

  it('debe renderizar las opciones de restaurantes disponibles en el dropdown', async () => {
    render(<UserFormDialog open={true} onClose={jest.fn()} isSuperadmin={true} />);

    const selectTrigger = screen.getByLabelText(/Restaurante Asignado/i);
    fireEvent.mouseDown(selectTrigger);

    const bellaVistaItems = await screen.findAllByText('La Trattoria Bella Vista');
    expect(bellaVistaItems.length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText('Bistró Gourmet Altamira')).toBeInTheDocument();
  });

  it('debe ocultar el selector de restaurantes si se elige el rol Comensal (CUSTOMER)', () => {
    render(<UserFormDialog open={true} onClose={jest.fn()} isSuperadmin={true} />);

    const roleSelect = screen.getByLabelText(/Rol a Asignar/i);
    fireEvent.mouseDown(roleSelect);
    const customerOption = screen.getByRole('option', { name: /Comensal/i });
    fireEvent.click(customerOption);

    expect(screen.queryByLabelText(/Restaurante Asignado/i)).not.toBeInTheDocument();
  });

  it('debe ocultar el selector de restaurantes cuando el usuario NO es Superadmin', () => {
    render(
      <UserFormDialog
        open={true}
        onClose={jest.fn()}
        isSuperadmin={false}
        activeRestaurantId="f5e9d381-8b01-441f-a2e1-4c5b6a789012"
      />
    );

    expect(screen.queryByLabelText(/Restaurante Asignado/i)).not.toBeInTheDocument();
  });

  it('debe mostrar el mensaje específico de email duplicado y marcar el input email cuando Superadmin intenta repetir un correo', async () => {
    const onCloseMock = jest.fn();
    mockMutateAdminAsync.mockRejectedValueOnce(createDuplicateEmailError());

    render(<UserFormDialog open={true} onClose={onCloseMock} isSuperadmin={true} />);

    fireEvent.change(screen.getByLabelText(/Nombre Completo/i), {
      target: { value: 'Gerardo Blanco' },
    });
    fireEvent.change(screen.getByLabelText(/Correo Electrónico/i), {
      target: { value: 'repetido@trattoria.com' },
    });
    fireEvent.change(screen.getByLabelText(/Contraseña Temporal/i), {
      target: { value: 'Password123!' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Crear Usuario/i }));

    await waitFor(() => {
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith(EMAIL_ALREADY_EXISTS_MESSAGE, {
        variant: 'error',
      });
    });

    expect(await screen.findByText(EMAIL_ALREADY_EXISTS_MESSAGE)).toBeInTheDocument();
    expect(onCloseMock).not.toHaveBeenCalled();
  });

  it('debe mostrar el mensaje específico de email duplicado y marcar el input email cuando Restaurant Admin intenta repetir un correo', async () => {
    const onCloseMock = jest.fn();
    mockMutateStaffAsync.mockRejectedValueOnce(createDuplicateEmailError());

    render(
      <UserFormDialog
        open={true}
        onClose={onCloseMock}
        isSuperadmin={false}
        activeRestaurantId="f5e9d381-8b01-441f-a2e1-4c5b6a789012"
      />
    );

    fireEvent.change(screen.getByLabelText(/Nombre Completo/i), {
      target: { value: 'Sofía Martínez' },
    });
    fireEvent.change(screen.getByLabelText(/Correo Electrónico/i), {
      target: { value: 'sofia@trattoria.com' },
    });
    fireEvent.change(screen.getByLabelText(/Contraseña Temporal/i), {
      target: { value: 'Password123!' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Crear Usuario/i }));

    await waitFor(() => {
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith(EMAIL_ALREADY_EXISTS_MESSAGE, {
        variant: 'error',
      });
    });

    expect(await screen.findByText(EMAIL_ALREADY_EXISTS_MESSAGE)).toBeInTheDocument();
    expect(onCloseMock).not.toHaveBeenCalled();
  });
});
