import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import RestaurantDetailPage from './page';
import { useRestaurantAvailability, useRestaurantDetail } from '@/hooks/useMarketplace';
import { useAuth } from '@/context/AuthContext';
import { useCreateReservation } from '@/hooks/useReservations';
import { useRestaurantReviews } from '@/hooks/useReviews';
import { useSnackbar } from 'notistack';
import { ReservationStatusEnum } from '@reservas/shared';

jest.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'la-trattoria-bella-vista' }),
}));

jest.mock('@/hooks/useMarketplace');
jest.mock('@/hooks/useReservations', () => ({
  useCreateReservation: jest.fn(),
}));
jest.mock('@/hooks/useReviews', () => ({
  useRestaurantReviews: jest.fn(),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));
jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));
jest.mock('@/components/common/ThemeToggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

const mockUseRestaurantDetail = useRestaurantDetail as jest.MockedFunction<
  typeof useRestaurantDetail
>;
const mockUseRestaurantAvailability = useRestaurantAvailability as jest.MockedFunction<
  typeof useRestaurantAvailability
>;

describe('RestaurantDetailPage (/restaurantes/[slug])', () => {
  const mockCreateMutateAsync = jest.fn();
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
    (useCreateReservation as jest.Mock).mockReturnValue({
      mutateAsync: mockCreateMutateAsync,
      isPending: false,
    });
    (useRestaurantReviews as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
    });
    mockUseRestaurantAvailability.mockReturnValue({
      data: {
        restaurantId: 'rest-1',
        date: '2026-11-20',
        partySize: 2,
        maxPaxPerSlot: 25,
        shifts: [
          {
            shiftName: 'Almuerzo',
            slots: [
              { time: '12:00:00', available: true, remainingPax: 14 },
              { time: '12:30:00', available: false, remainingPax: 1 },
            ],
          },
        ],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useRestaurantAvailability>);
  });

  it('debe renderizar la información pública, zonas y horarios agrupados de atención', () => {
    mockUseRestaurantDetail.mockReturnValue({
      data: {
        id: 'rest-1',
        cityId: 'city-1',
        cityName: 'Caracas',
        citySlug: 'caracas',
        name: 'La Trattoria Bella Vista',
        slug: 'la-trattoria-bella-vista',
        description: 'Auténtica experiencia gastronómica italiana.',
        address: 'Av. Principal de Las Mercedes, Caracas',
        bannerUrl: null,
        maxPaxPerSlot: 25,
        avgRating: 4.85,
        totalReviews: 128,
        isActive: true,
        operatingHours: [
          ...[1, 2, 3, 4, 5].flatMap((dayOfWeek) => [
            {
              id: `oh-a-${dayOfWeek}`,
              restaurantId: 'rest-1',
              dayOfWeek,
              shiftName: 'Almuerzo',
              openTime: '12:00:00',
              closeTime: '16:00:00',
              slotDurationMinutes: 90,
              isClosed: false,
            },
            {
              id: `oh-c-${dayOfWeek}`,
              restaurantId: 'rest-1',
              dayOfWeek,
              shiftName: 'Cena',
              openTime: '19:00:00',
              closeTime: '23:00:00',
              slotDurationMinutes: 90,
              isClosed: false,
            },
          ]),
        ],
        zones: [
          {
            id: 'zone-1',
            restaurantId: 'rest-1',
            name: 'Terraza Exterior',
            displayOrder: 1,
          },
        ],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useRestaurantDetail>);

    render(<RestaurantDetailPage />);

    expect(screen.getByRole('link', { name: /ReservasManager/i })).toHaveAttribute('href', '/');
    expect(screen.getByText('La Trattoria Bella Vista')).toBeInTheDocument();
    expect(
      screen.getByText('Auténtica experiencia gastronómica italiana.')
    ).toBeInTheDocument();
    expect(screen.getByText('Terraza Exterior')).toBeInTheDocument();
    expect(screen.getByText('Lunes a Viernes')).toBeInTheDocument();
    expect(screen.getByText('Almuerzo · 12:00 - 16:00')).toBeInTheDocument();
    expect(screen.getByText('Cena · 19:00 - 23:00')).toBeInTheDocument();
    expect(screen.getByText(/Consultar Disponibilidad/i)).toBeInTheDocument();
    expect(screen.getByText('12:00')).toBeInTheDocument();
    expect(screen.getByText(/14 cupos/i)).toBeInTheDocument();
  });

  it('permite ajustar personas con botones + / -, elegir ambiente preferido y confirmar reserva', async () => {
    mockUseRestaurantDetail.mockReturnValue({
      data: {
        id: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
        cityId: 'city-1',
        cityName: 'Caracas',
        citySlug: 'caracas',
        name: 'La Trattoria Bella Vista',
        slug: 'la-trattoria-bella-vista',
        description: 'Auténtica experiencia gastronómica italiana.',
        address: 'Av. Principal de Las Mercedes, Caracas',
        bannerUrl: null,
        maxPaxPerSlot: 25,
        avgRating: 4.85,
        totalReviews: 128,
        isActive: true,
        operatingHours: [],
        zones: [
          {
            id: 'zone-1',
            restaurantId: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
            name: 'Terraza Exterior',
            displayOrder: 1,
          },
        ],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useRestaurantDetail>);

    mockCreateMutateAsync.mockResolvedValue({
      id: 'res-1',
      status: ReservationStatusEnum.CONFIRMED,
      manageToken: 'tok_live_123',
      manageUrl: 'http://localhost:3000/reservas/gestionar/tok_live_123',
      reservationDate: '2026-11-25',
      startTime: '12:00:00',
      endTime: '13:30:00',
      partySize: 3,
    });

    render(<RestaurantDetailPage />);

    // Verificar selector numérico controlado únicamente por botones + / - (sin input[type="number"] ni flechas)
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    const paxDisplay = screen.getByLabelText('Comensales');
    expect(paxDisplay.tagName).not.toBe('INPUT');
    expect(paxDisplay).toHaveTextContent('2');

    fireEvent.click(screen.getByRole('button', { name: /Aumentar comensales/i }));
    expect(paxDisplay).toHaveTextContent('3');
    fireEvent.click(screen.getByRole('button', { name: /Disminuir comensales/i }));
    expect(paxDisplay).toHaveTextContent('2');
    fireEvent.click(screen.getByRole('button', { name: /Aumentar comensales/i }));
    expect(paxDisplay).toHaveTextContent('3');

    // Seleccionar ambiente preferido
    fireEvent.click(screen.getByText('Terraza Exterior'));

    fireEvent.click(screen.getByRole('button', { name: /12:00/i }));

    fireEvent.change(screen.getByLabelText(/Nombre completo/i), {
      target: { value: 'Mariana Gómez' },
    });
    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'mariana@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Teléfono/i), {
      target: { value: '+584149876543' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Confirmar Reserva/i }));

    await waitFor(() => {
      expect(mockCreateMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          restaurantId: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
          startTime: '12:00:00',
          partySize: 3,
          notes: 'Ambiente preferido: Terraza Exterior',
          guestName: 'Mariana Gómez',
          guestEmail: 'mariana@example.com',
          guestPhone: '+584149876543',
        })
      );
    });

    expect(await screen.findByText(/Reserva Confirmada/i)).toBeInTheDocument();
  });

  it('debe marcar error por campo y notificar warning en notistack si el correo de invitado es inválido', async () => {
    mockUseRestaurantDetail.mockReturnValue({
      data: {
        id: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
        cityId: 'city-1',
        cityName: 'Caracas',
        citySlug: 'caracas',
        name: 'La Trattoria Bella Vista',
        slug: 'la-trattoria-bella-vista',
        description: 'Auténtica cocina italiana.',
        address: 'Av. Principal de Las Mercedes, Caracas',
        bannerUrl: null,
        maxPaxPerSlot: 25,
        avgRating: 4.85,
        totalReviews: 128,
        isActive: true,
        operatingHours: [],
        zones: [],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useRestaurantDetail>);

    render(<RestaurantDetailPage />);

    fireEvent.click(screen.getByRole('button', { name: /12:00/i }));
    fireEvent.change(screen.getByLabelText(/Nombre completo/i), {
      target: { value: 'Mariana Gómez' },
    });
    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'correo-malo' },
    });
    fireEvent.change(screen.getByLabelText(/Teléfono/i), {
      target: { value: '+584149876543' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar Reserva/i }));

    expect(await screen.findByText(/Debe ser un correo electrónico válido/i)).toBeInTheDocument();
    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Debe ser un correo electrónico válido', {
      variant: 'warning',
    });
    expect(mockCreateMutateAsync).not.toHaveBeenCalled();
  });

  it('debe mostrar mensaje amigable si el restaurante no existe o no está disponible', () => {
    mockUseRestaurantDetail.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as unknown as ReturnType<typeof useRestaurantDetail>);

    render(<RestaurantDetailPage />);

    expect(screen.getByText(/Restaurante no disponible/i)).toBeInTheDocument();
  });

  it('debe renderizar la sección de reseñas verificadas de comensales', () => {
    mockUseRestaurantDetail.mockReturnValue({
      data: {
        id: 'rest-1',
        cityId: 'city-1',
        cityName: 'Caracas',
        citySlug: 'caracas',
        name: 'La Trattoria Bella Vista',
        slug: 'la-trattoria-bella-vista',
        description: 'Auténtica cocina italiana.',
        address: 'Av. Principal de Las Mercedes, Caracas',
        bannerUrl: null,
        maxPaxPerSlot: 25,
        avgRating: 4.67,
        totalReviews: 1,
        isActive: true,
        operatingHours: [],
        zones: [],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useRestaurantDetail>);

    (useRestaurantReviews as jest.Mock).mockReturnValue({
      data: [
        {
          id: 'rev-1',
          customerName: 'Sofía Navarro',
          ratingFood: 5,
          ratingAmbiance: 4,
          ratingService: 5,
          overallScore: 4.67,
          comment: 'Pasta artesanal espectacular y terraza muy agradable.',
          createdAt: '2026-11-15T12:00:00.000Z',
        },
      ],
      isLoading: false,
      isError: false,
    });

    render(<RestaurantDetailPage />);

    expect(
      screen.getByRole('heading', { name: /Reseñas Verificadas/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Sofía Navarro')).toBeInTheDocument();
    expect(
      screen.getByText(/Pasta artesanal espectacular y terraza muy agradable\./i)
    ).toBeInTheDocument();
  });
});
