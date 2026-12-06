import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ReservationStatusEnum } from '@reservas/shared';
import EvaluateReservationPage from './page';
import { useManageReservation } from '@/hooks/useReservations';
import { useCreateReview } from '@/hooks/useReviews';
import { useSnackbar } from 'notistack';

let mockTokenParam: string | null = 'tok_review_123';

jest.mock('next/navigation', () => ({
  useParams: () => ({ id: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012' }),
  useSearchParams: () => ({
    get: (key: string) => (key === 'token' ? mockTokenParam : null),
  }),
}));

jest.mock('@/hooks/useReservations', () => ({
  useManageReservation: jest.fn(),
}));

jest.mock('@/hooks/useReviews', () => ({
  useCreateReview: jest.fn(),
}));

jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));

jest.mock('@/components/common/ThemeToggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

describe('EvaluateReservationPage (/resenas/evaluar/[id])', () => {
  const mockCreateMutateAsync = jest.fn();
  const mockEnqueueSnackbar = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockTokenParam = 'tok_review_123';
    (useSnackbar as jest.Mock).mockReturnValue({ enqueueSnackbar: mockEnqueueSnackbar });
    (useCreateReview as jest.Mock).mockReturnValue({
      mutateAsync: mockCreateMutateAsync,
      isPending: false,
    });
    (useManageReservation as jest.Mock).mockReturnValue({
      data: {
        id: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
        restaurant: {
          id: 'rest-1',
          name: 'La Trattoria Bella Vista',
          slug: 'la-trattoria-bella-vista',
          address: 'Av. Principal de Las Mercedes',
        },
        customerName: 'Mariana Gómez',
        partySize: 2,
        reservationDate: '2026-11-14T00:00:00.000Z',
        startTime: '19:30:00',
        endTime: '21:00:00',
        status: ReservationStatusEnum.ATTENDED,
        notes: null,
        canCancel: false,
      },
      isLoading: false,
      isError: false,
    });
  });

  it('debe renderizar las tres dimensiones (Comida, Ambiente, Servicio) y enviar la reseña verificada', async () => {
    mockCreateMutateAsync.mockResolvedValue({
      id: 'rev-1',
      overallScore: 4.67,
      createdAt: '2026-11-15T18:00:00.000Z',
    });

    render(<EvaluateReservationPage />);

    expect(screen.getByText(/La Trattoria Bella Vista/i)).toBeInTheDocument();
    expect(screen.getByText('Comida')).toBeInTheDocument();
    expect(screen.getByText('Ambiente')).toBeInTheDocument();
    expect(screen.getByText('Servicio')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Ambiente: 4 de 5'));
    fireEvent.change(screen.getByLabelText(/Comentario \(opcional\)/i), {
      target: { value: 'Excelente risotto y atención impecable.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enviar Calificación/i }));

    await waitFor(() => {
      expect(mockCreateMutateAsync).toHaveBeenCalledWith({
        reservationId: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
        manageToken: 'tok_review_123',
        ratingFood: 5,
        ratingAmbiance: 4,
        ratingService: 5,
        comment: 'Excelente risotto y atención impecable.',
      });
    });

    expect(await screen.findByText(/¡Gracias por tu reseña!/i)).toBeInTheDocument();
    expect(mockEnqueueSnackbar).toHaveBeenCalled();
  });

  it('debe mostrar mensaje de error cuando el enlace no contiene token válido', () => {
    mockTokenParam = null;
    (useManageReservation as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    });

    render(<EvaluateReservationPage />);

    expect(
      screen.getByText(/Enlace de evaluación inválido o expirado/i)
    ).toBeInTheDocument();
  });
});
