import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { TableStatusEnum } from '@reservas/shared';
import AdminSalaPage from './page';
import {
  useBatchUpdateTablePositions,
  useCreateTable,
  useCreateZone,
  useDeleteZone,
  useFloorPlanLayout,
  useUpdateTable,
  useUpdateZone,
} from '@/hooks/useFloorPlan';
import { useSnackbar } from 'notistack';

jest.mock('@/components/layout/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/hooks/useFloorPlan', () => ({
  useFloorPlanLayout: jest.fn(),
  useCreateZone: jest.fn(),
  useUpdateZone: jest.fn(),
  useDeleteZone: jest.fn(),
  useCreateTable: jest.fn(),
  useUpdateTable: jest.fn(),
  useBatchUpdateTablePositions: jest.fn(),
}));

jest.mock('notistack', () => ({
  useSnackbar: jest.fn(),
}));

describe('AdminSalaPage (/admin/sala)', () => {
  const mockCreateZoneMutateAsync = jest.fn();
  const mockUpdateZoneMutateAsync = jest.fn();
  const mockDeleteZoneMutateAsync = jest.fn();
  const mockCreateTableMutateAsync = jest.fn();
  const mockUpdateTableMutateAsync = jest.fn();
  const mockBatchUpdatePositionsMutateAsync = jest.fn();
  const mockEnqueueSnackbar = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useSnackbar as jest.Mock).mockReturnValue({ enqueueSnackbar: mockEnqueueSnackbar });
    (useCreateZone as jest.Mock).mockReturnValue({
      mutateAsync: mockCreateZoneMutateAsync,
      isPending: false,
    });
    (useUpdateZone as jest.Mock).mockReturnValue({
      mutateAsync: mockUpdateZoneMutateAsync,
      isPending: false,
    });
    (useDeleteZone as jest.Mock).mockReturnValue({
      mutateAsync: mockDeleteZoneMutateAsync,
      isPending: false,
    });
    (useCreateTable as jest.Mock).mockReturnValue({
      mutateAsync: mockCreateTableMutateAsync,
      isPending: false,
    });
    (useUpdateTable as jest.Mock).mockReturnValue({
      mutateAsync: mockUpdateTableMutateAsync,
      isPending: false,
    });
    (useBatchUpdateTablePositions as jest.Mock).mockReturnValue({
      mutateAsync: mockBatchUpdatePositionsMutateAsync,
      isPending: false,
    });
    (useFloorPlanLayout as jest.Mock).mockReturnValue({
      data: {
        restaurantId: 'rest-1',
        date: '2026-11-20',
        zones: [
          {
            id: 'f1f7a290-75d1-4cb3-91ea-02a83e020001',
            restaurantId: 'rest-1',
            name: 'Terraza Exterior',
            displayOrder: 1,
            tables: [
              {
                id: 't1-id',
                restaurantId: 'rest-1',
                zoneId: 'f1f7a290-75d1-4cb3-91ea-02a83e020001',
                identifier: 'T1',
                capacity: 4,
                gridX: 150,
                gridY: 200,
                status: TableStatusEnum.AVAILABLE,
                isActive: true,
                currentReservation: null,
              },
            ],
          },
          {
            id: 'f1f7a290-75d1-4cb3-91ea-02a83e020002',
            restaurantId: 'rest-1',
            name: 'Entrada',
            displayOrder: 2,
            tables: [],
          },
        ],
      },
      isLoading: false,
      isError: false,
    });
  });

  it('muestra botones superiores homogéneos (outlined), la lista de zonas sin formularios fijos y crea zona mediante modal', async () => {
    mockCreateZoneMutateAsync.mockResolvedValue({
      id: 'zone-3',
      name: 'Salón VIP',
      displayOrder: 3,
    });

    render(<AdminSalaPage />);

    const createZoneBtn = screen.getByRole('button', { name: /Crear Zona/i });
    const createTableBtn = screen.getByRole('button', { name: /Nueva Mesa/i });
    const hostessLink = screen.getByRole('link', { name: /Abrir Panel Hostess/i });

    expect(createZoneBtn).toHaveClass('MuiButton-outlined');
    expect(createZoneBtn).not.toHaveClass('MuiButton-contained');
    expect(createTableBtn).toHaveClass('MuiButton-outlined');
    expect(hostessLink).toHaveClass('MuiButton-outlined');

    expect(screen.getAllByText('Terraza Exterior').length).toBeGreaterThan(0);
    expect(screen.getByText('T1')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Nombre de la zona/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Identificador de mesa/i)).not.toBeInTheDocument();

    fireEvent.click(createZoneBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Nombre de la zona/i), {
      target: { value: 'Salón VIP' },
    });
    fireEvent.change(screen.getByLabelText(/Orden de visualización/i), {
      target: { value: '3' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Zona/i }));

    await waitFor(() => {
      expect(mockCreateZoneMutateAsync).toHaveBeenCalledWith({
        name: 'Salón VIP',
        displayOrder: 3,
      });
    });

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Zona creada correctamente', {
      variant: 'success',
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('requiere confirmación en modal antes de eliminar una zona vacía y deshabilita borrado si tiene mesas', async () => {
    mockDeleteZoneMutateAsync.mockResolvedValue({ deleted: true });

    render(<AdminSalaPage />);

    expect(screen.getByRole('button', { name: /Eliminar zona Terraza Exterior/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Eliminar zona Entrada/i }));
    expect(mockDeleteZoneMutateAsync).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/¿Seguro que deseas eliminar la zona/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(mockDeleteZoneMutateAsync).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Eliminar zona Entrada/i }));
    fireEvent.click(screen.getByRole('button', { name: /Eliminar Zona/i }));

    await waitFor(() => {
      expect(mockDeleteZoneMutateAsync).toHaveBeenCalledWith({
        id: 'f1f7a290-75d1-4cb3-91ea-02a83e020002',
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('sugiere automáticamente el identificador de nueva mesa por zona, permite editarlo y usa posición inicial automática', async () => {
    mockCreateTableMutateAsync.mockResolvedValue({ id: 't2-id', identifier: 'T2' });

    render(<AdminSalaPage />);

    fireEvent.click(screen.getByRole('button', { name: /Nueva Mesa/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Coordenada X/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Coordenada Y/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Identificador de mesa/i)).toHaveValue('T2');

    fireEvent.click(screen.getByRole('button', { name: /Guardar Mesa/i }));

    await waitFor(() => {
      expect(mockCreateTableMutateAsync).toHaveBeenCalledWith({
        zoneId: 'f1f7a290-75d1-4cb3-91ea-02a83e020001',
        identifier: 'T2',
        capacity: 4,
        gridX: expect.any(Number),
        gridY: expect.any(Number),
      });
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Nueva Mesa/i }));
    fireEvent.change(screen.getByLabelText(/Identificador de mesa/i), {
      target: { value: 'M5' },
    });
    fireEvent.change(screen.getByLabelText(/Capacidad/i), {
      target: { value: '6' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Mesa/i }));

    await waitFor(() => {
      expect(mockCreateTableMutateAsync).toHaveBeenCalledWith({
        zoneId: 'f1f7a290-75d1-4cb3-91ea-02a83e020001',
        identifier: 'M5',
        capacity: 6,
        gridX: expect.any(Number),
        gridY: expect.any(Number),
      });
    });

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Mesa creada correctamente', {
      variant: 'success',
    });
  });

  it('permite editar una zona existente mediante modal', async () => {
    mockUpdateZoneMutateAsync.mockResolvedValue({
      id: 'f1f7a290-75d1-4cb3-91ea-02a83e020001',
      name: 'Terraza Norte',
      displayOrder: 3,
    });

    render(<AdminSalaPage />);

    fireEvent.click(screen.getByRole('button', { name: /Editar zona Terraza Exterior/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre de la zona/i)).toHaveValue('Terraza Exterior');

    fireEvent.change(screen.getByLabelText(/Nombre de la zona/i), {
      target: { value: 'Terraza Norte' },
    });
    fireEvent.change(screen.getByLabelText(/Orden de visualización/i), {
      target: { value: '3' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Zona/i }));

    await waitFor(() => {
      expect(mockUpdateZoneMutateAsync).toHaveBeenCalledWith({
        id: 'f1f7a290-75d1-4cb3-91ea-02a83e020001',
        name: 'Terraza Norte',
        displayOrder: 3,
      });
    });
  });

  it('permite editar los datos de una mesa seleccionada mediante modal', async () => {
    mockUpdateTableMutateAsync.mockResolvedValue({
      id: 't1-id',
      identifier: 'T1-VIP',
      capacity: 6,
    });

    render(<AdminSalaPage />);

    fireEvent.click(screen.getByRole('button', { name: /Mesa T1/i }));
    fireEvent.click(screen.getByRole('button', { name: /Editar mesa/i }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(/Identificador de mesa/i)).toHaveValue('T1');

    fireEvent.change(screen.getByLabelText(/Identificador de mesa/i), {
      target: { value: 'T1-VIP' },
    });
    fireEvent.change(screen.getByLabelText(/Capacidad/i), {
      target: { value: '6' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Mesa/i }));

    await waitFor(() => {
      expect(mockUpdateTableMutateAsync).toHaveBeenCalledWith({
        id: 't1-id',
        zoneId: 'f1f7a290-75d1-4cb3-91ea-02a83e020001',
        identifier: 'T1-VIP',
        capacity: 6,
        isActive: true,
      });
    });
  });

  it('permite arrastrar mesas en borrador sin llamar a la API, descartar cambios y guardar posiciones al confirmar', async () => {
    mockBatchUpdatePositionsMutateAsync.mockResolvedValue([
      {
        id: 't1-id',
        gridX: 420,
        gridY: 500,
      },
    ]);

    render(<AdminSalaPage />);

    const canvas = screen.getByTestId('floor-plan-canvas');
    jest.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);

    const tableButton = screen.getByRole('button', { name: /Mesa T1/i });
    fireEvent(tableButton, new MouseEvent('pointerdown', { bubbles: true, clientX: 150, clientY: 100 }));
    fireEvent(canvas, new MouseEvent('pointermove', { bubbles: true, clientX: 420, clientY: 250 }));
    fireEvent(canvas, new MouseEvent('pointerup', { bubbles: true, clientX: 420, clientY: 250 }));

    expect(mockUpdateTableMutateAsync).not.toHaveBeenCalled();
    expect(mockBatchUpdatePositionsMutateAsync).not.toHaveBeenCalled();
    expect(screen.getByText(/1 mesa con cambios de posición sin guardar/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Descartar cambios/i }));
    expect(screen.queryByText(/cambios de posición sin guardar/i)).not.toBeInTheDocument();
    expect(mockBatchUpdatePositionsMutateAsync).not.toHaveBeenCalled();

    fireEvent(tableButton, new MouseEvent('pointerdown', { bubbles: true, clientX: 150, clientY: 100 }));
    fireEvent(canvas, new MouseEvent('pointermove', { bubbles: true, clientX: 420, clientY: 250 }));
    fireEvent(canvas, new MouseEvent('pointerup', { bubbles: true, clientX: 420, clientY: 250 }));

    fireEvent.click(screen.getByRole('button', { name: /Guardar posiciones/i }));

    await waitFor(() => {
      expect(mockBatchUpdatePositionsMutateAsync).toHaveBeenCalledWith([
        {
          id: 't1-id',
          gridX: 420,
          gridY: 500,
        },
      ]);
    });

    expect(mockUpdateTableMutateAsync).not.toHaveBeenCalled();
    expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Posiciones de mesas guardadas', {
      variant: 'success',
    });
    await waitFor(() => {
      expect(screen.queryByText(/cambios de posición sin guardar/i)).not.toBeInTheDocument();
    });
  });
});
