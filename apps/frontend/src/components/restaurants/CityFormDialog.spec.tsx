import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CityFormDialog } from './CityFormDialog';
import { useCreateCity, useUpdateCity } from '@/hooks/useRestaurants';

jest.mock('@/hooks/useRestaurants');
jest.mock('notistack', () => ({
  useSnackbar: () => ({ enqueueSnackbar: jest.fn() }),
}));

const mockUseCreateCity = useCreateCity as jest.MockedFunction<typeof useCreateCity>;
const mockUseUpdateCity = useUpdateCity as jest.MockedFunction<typeof useUpdateCity>;

function createMutationMock<T>(mutateAsyncFn = jest.fn()): T {
  return {
    mutateAsync: mutateAsyncFn,
    isPending: false,
  } as unknown as T;
}

describe('CityFormDialog', () => {
  const mockMutateAsync = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseCreateCity.mockReturnValue(
      createMutationMock<ReturnType<typeof useCreateCity>>(mockMutateAsync),
    );
    mockUseUpdateCity.mockReturnValue(
      createMutationMock<ReturnType<typeof useUpdateCity>>(),
    );
  });

  it('debe renderizar el label "URL" y autogenerar el slug a partir del nombre de la ciudad', () => {
    render(<CityFormDialog open={true} onClose={jest.fn()} />);

    expect(screen.getByLabelText(/^URL$/i)).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/Nombre de la Ciudad/i);
    fireEvent.change(nameInput, { target: { value: 'San Cristóbal' } });

    const urlInput = screen.getByLabelText(/^URL$/i) as HTMLInputElement;
    expect(urlInput.value).toBe('san-cristobal');
  });

  it('debe permitir editar la URL manualmente y no sobreescribirla si ya fue modificada', () => {
    render(<CityFormDialog open={true} onClose={jest.fn()} />);

    const urlInput = screen.getByLabelText(/^URL$/i) as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: 'sc-tachira' } });

    const nameInput = screen.getByLabelText(/Nombre de la Ciudad/i);
    fireEvent.change(nameInput, { target: { value: 'San Cristóbal Capital' } });

    expect(urlInput.value).toBe('sc-tachira');
  });

  it('debe enviar los datos al registrar una nueva ciudad', async () => {
    render(<CityFormDialog open={true} onClose={jest.fn()} />);

    fireEvent.change(screen.getByLabelText(/Nombre de la Ciudad/i), {
      target: { value: 'Valencia' },
    });
    fireEvent.change(screen.getByLabelText(/País/i), {
      target: { value: 'Venezuela' },
    });

    const submitBtn = screen.getByRole('button', { name: /Crear Ciudad/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Valencia',
          slug: 'valencia',
          country: 'Venezuela',
        }),
      );
    });
  });
});

