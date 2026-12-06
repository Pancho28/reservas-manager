import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import AdminPacingPage from './page';
import { useMyOperatingHours, useUpdateMyOperatingHours } from '@/hooks/usePacing';
import { useSnackbar } from 'notistack';

jest.mock('@/components/layout/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/hooks/usePacing', () => ({
  useMyOperatingHours: jest.fn(),
  useUpdateMyOperatingHours: jest.fn(),
}));

jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));

const MOCK_CONFIG = {
  restaurantId: 'rest-1',
  maxPaxPerSlot: 25,
  operatingHours: [
    {
      id: 'oh-1',
      restaurantId: 'rest-1',
      dayOfWeek: 5,
      shiftName: 'Almuerzo',
      openTime: '12:00:00',
      closeTime: '15:00:00',
      slotDurationMinutes: 30,
      isClosed: false,
    },
  ],
};

describe('AdminPacingPage (/admin/pacing)', () => {
  const mockEnqueueSnackbar = jest.fn();
  const mockMutateAsync = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useSnackbar as jest.Mock).mockReturnValue({ enqueueSnackbar: mockEnqueueSnackbar });
    (useUpdateMyOperatingHours as jest.Mock).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    });
    (useMyOperatingHours as jest.Mock).mockReturnValue({
      data: MOCK_CONFIG,
      isLoading: false,
      isError: false,
    });
  });

  it('debe renderizar el aforo configurado y la grilla visual semanal de Lunes a Domingo', () => {
    render(<AdminPacingPage />);

    expect(screen.getByText(/Turnos & Pacing de Cocina/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Aforo máximo por bloque/i)).toHaveValue(25);

    ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].forEach((day) => {
      expect(screen.getByText(day)).toBeInTheDocument();
    });

    const fridayCard = screen.getByTestId('day-card-5');
    expect(within(fridayCard).getByText(/Abierto · 1 turno/i)).toBeInTheDocument();
    expect(within(fridayCard).getByText('Almuerzo')).toBeInTheDocument();
    expect(within(fridayCard).getByText('12:00 - 15:00')).toBeInTheDocument();

    const mondayCard = screen.getByTestId('day-card-1');
    expect(within(mondayCard).getByText('Cerrado')).toBeInTheDocument();
  });

  it('debe permitir modificar el aforo, agregar un turno por modal en un día y guardar', async () => {
    mockMutateAsync.mockResolvedValue({ ...MOCK_CONFIG, maxPaxPerSlot: 32 });

    render(<AdminPacingPage />);

    fireEvent.change(screen.getByLabelText(/Aforo máximo por bloque/i), {
      target: { value: '32' },
    });

    const fridayCard = screen.getByTestId('day-card-5');
    fireEvent.click(within(fridayCard).getByRole('button', { name: /Agregar turno/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Nombre del turno/i), {
      target: { value: 'Cena' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Apertura/i), {
      target: { value: '19:00' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Cierre/i), {
      target: { value: '22:00' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Guardar Turno/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(within(fridayCard).getByText('Cena')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Guardar Turnos y Pacing/i }));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        maxPaxPerSlot: 32,
        shifts: [
          {
            dayOfWeek: 5,
            shiftName: 'Almuerzo',
            openTime: '12:00:00',
            closeTime: '15:00:00',
            slotDurationMinutes: 30,
            isClosed: false,
          },
          {
            dayOfWeek: 5,
            shiftName: 'Cena',
            openTime: '19:00:00',
            closeTime: '22:00:00',
            slotDurationMinutes: 30,
            isClosed: false,
          },
        ],
      });
    });

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
      'Horarios y configuración de pacing actualizados',
      { variant: 'success' }
    );
  });

  it('permite cerrar un día con switch rápido y copiar turnos de Viernes a Sábado y Domingo', async () => {
    render(<AdminPacingPage />);

    const fridayCard = screen.getByTestId('day-card-5');
    fireEvent.click(within(fridayCard).getByRole('button', { name: /Copiar horarios/i }));

    const copyDialog = screen.getByRole('dialog');
    fireEvent.click(within(copyDialog).getByLabelText('Sábado'));
    fireEvent.click(within(copyDialog).getByLabelText('Domingo'));
    fireEvent.click(within(copyDialog).getByRole('button', { name: /Aplicar copia/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
      'Horarios copiados. Recuerda guardar los cambios.',
      { variant: 'success' }
    );

    expect(within(screen.getByTestId('day-card-6')).getByText('Almuerzo')).toBeInTheDocument();
    expect(within(screen.getByTestId('day-card-0')).getByText('Almuerzo')).toBeInTheDocument();

    const fridaySwitch = screen.getByRole('checkbox', { name: /Alternar estado de Viernes/i });
    fireEvent.click(fridaySwitch);
    expect(within(fridayCard).getByText(/Cerrado/i)).toBeInTheDocument();
  });
});
