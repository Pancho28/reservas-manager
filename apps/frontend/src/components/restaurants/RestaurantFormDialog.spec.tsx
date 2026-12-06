import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RestaurantFormDialog } from './RestaurantFormDialog';
import {
  useAdminCities,
  useCreateRestaurant,
  useUpdateRestaurant,
} from '@/hooks/useRestaurants';

jest.mock('@/hooks/useRestaurants');
jest.mock('notistack', () => ({
  useSnackbar: () => ({ enqueueSnackbar: jest.fn() }),
}));

const mockUseCities = useAdminCities as jest.MockedFunction<typeof useAdminCities>;
const mockUseCreateRestaurant = useCreateRestaurant as jest.MockedFunction<typeof useCreateRestaurant>;
const mockUseUpdateRestaurant = useUpdateRestaurant as jest.MockedFunction<typeof useUpdateRestaurant>;

function createMutationMock<T>(mutateAsyncFn = jest.fn()): T {
  return {
    mutateAsync: mutateAsyncFn,
    isPending: false,
  } as unknown as T;
}

describe('RestaurantFormDialog', () => {
  const mockMutateAsync = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseCities.mockReturnValue({
      data: [
        {
          id: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
          name: 'Caracas',
          slug: 'caracas',
          country: 'Venezuela',
          timezone: 'America/Caracas',
          isActive: true,
        },
      ],
      isLoading: false,
    } as unknown as ReturnType<typeof useAdminCities>);

    mockUseCreateRestaurant.mockReturnValue(
      createMutationMock<ReturnType<typeof useCreateRestaurant>>(mockMutateAsync),
    );
    mockUseUpdateRestaurant.mockReturnValue(
      createMutationMock<ReturnType<typeof useUpdateRestaurant>>(),
    );
  });

  it('debe renderizar la etiqueta "URL" y autogenerar el slug a partir del nombre', () => {
    render(<RestaurantFormDialog open={true} onClose={jest.fn()} />);

    expect(screen.getByLabelText(/^URL$/i)).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/Nombre del Restaurante/i);
    fireEvent.change(nameInput, { target: { value: 'Restaurante Magnífico Italiano' } });

    const urlInput = screen.getByLabelText(/^URL$/i) as HTMLInputElement;
    expect(urlInput.value).toBe('restaurante-magnifico-italiano');
  });

  it('debe permitir editar la URL manualmente y no sobreescribirla si ya fue modificada', () => {
    render(<RestaurantFormDialog open={true} onClose={jest.fn()} />);

    const urlInput = screen.getByLabelText(/^URL$/i) as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: 'mi-url-personalizada' } });

    const nameInput = screen.getByLabelText(/Nombre del Restaurante/i);
    fireEvent.change(nameInput, { target: { value: 'Otro Nombre Distinto' } });

    expect(urlInput.value).toBe('mi-url-personalizada');
  });

  it('debe enviar el formulario exitosamente al presionar "Crear Restaurante"', async () => {
    render(<RestaurantFormDialog open={true} onClose={jest.fn()} />);

    fireEvent.change(screen.getByLabelText(/Nombre del Restaurante/i), {
      target: { value: 'La Trattoria Bella Vista' },
    });
    fireEvent.change(screen.getByLabelText(/Dirección Física/i), {
      target: { value: 'Av. Principal de Las Mercedes' },
    });

    const submitBtn = screen.getByRole('button', { name: /Crear Restaurante/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'La Trattoria Bella Vista',
          slug: 'la-trattoria-bella-vista',
          address: 'Av. Principal de Las Mercedes',
          cityId: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
        }),
      );
    });
  });
});
