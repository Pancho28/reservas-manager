import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import MyRestaurantPage from './page';
import { useMyRestaurant, useUpdateMyRestaurant } from '@/hooks/useRestaurants';
import { useSnackbar } from 'notistack';

jest.mock('@/components/layout/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/hooks/useRestaurants', () => ({
  useMyRestaurant: jest.fn(),
  useUpdateMyRestaurant: jest.fn(),
}));

jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));

const MOCK_RESTAURANT = {
  id: 'rest-1',
  cityId: 'city-1',
  cityName: 'Santiago',
  citySlug: 'santiago',
  name: 'La Trattoria',
  slug: 'la-trattoria',
  description: 'Cocina italiana tradicional',
  address: 'Av. Providencia 1234',
  bannerUrl: 'https://cdn.example.com/banner-old.jpg',
  avgRating: 4.8,
  totalReviews: 12,
  isActive: true,
  maxPaxPerSlot: 24,
};

describe('MyRestaurantPage', () => {
  const mockEnqueueSnackbar = jest.fn();
  const mockMutateAsync = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useSnackbar as jest.Mock).mockReturnValue({ enqueueSnackbar: mockEnqueueSnackbar });
    (useUpdateMyRestaurant as jest.Mock).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    });
  });

  it('debe mostrar la ficha de solo lectura y precargar los campos editables del local', () => {
    (useMyRestaurant as jest.Mock).mockReturnValue({
      data: MOCK_RESTAURANT,
      isLoading: false,
      isError: false,
    });

    render(<MyRestaurantPage />);

    expect(screen.getByText('La Trattoria')).toBeInTheDocument();
    expect(screen.getByText('Santiago')).toBeInTheDocument();
    expect(screen.getByText('/restaurantes/la-trattoria')).toBeInTheDocument();

    expect(screen.getByLabelText(/Dirección/i)).toHaveValue('Av. Providencia 1234');
    expect(screen.getByLabelText(/Descripción/i)).toHaveValue('Cocina italiana tradicional');
    expect(screen.getByLabelText(/URL del Banner/i)).toHaveValue(
      'https://cdn.example.com/banner-old.jpg'
    );
    expect(screen.getByLabelText(/Aforo máximo por turno/i)).toHaveValue(24);
  });

  it('debe actualizar la vista previa del banner en vivo al editar el campo bannerUrl', async () => {
    (useMyRestaurant as jest.Mock).mockReturnValue({
      data: { ...MOCK_RESTAURANT, bannerUrl: null },
      isLoading: false,
      isError: false,
    });

    render(<MyRestaurantPage />);

    expect(screen.getByText(/Sin imagen configurada/i)).toBeInTheDocument();

    const bannerInput = screen.getByLabelText(/URL del Banner/i);
    fireEvent.change(bannerInput, {
      target: { value: 'https://cdn.example.com/banner-new.jpg' },
    });

    await waitFor(() => {
      const previewImg = screen.getByRole('img', { name: /Vista previa del banner/i });
      expect(previewImg).toHaveAttribute('src', 'https://cdn.example.com/banner-new.jpg');
    });
  });

  it('debe enviar el formulario validado y notificar al usuario al guardar', async () => {
    (useMyRestaurant as jest.Mock).mockReturnValue({
      data: MOCK_RESTAURANT,
      isLoading: false,
      isError: false,
    });
    mockMutateAsync.mockResolvedValue({
      ...MOCK_RESTAURANT,
      maxPaxPerSlot: 30,
    });

    render(<MyRestaurantPage />);

    fireEvent.change(screen.getByLabelText(/Aforo máximo por turno/i), {
      target: { value: '30' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        address: 'Av. Providencia 1234',
        description: 'Cocina italiana tradicional',
        bannerUrl: 'https://cdn.example.com/banner-old.jpg',
        maxPaxPerSlot: 30,
      });
    });

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
      'Perfil de tu restaurante actualizado correctamente',
      { variant: 'success' }
    );
  });
});
