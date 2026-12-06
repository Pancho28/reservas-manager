import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DateField } from './DateField';

describe('DateField (dd/mm/yyyy)', () => {
  it('muestra la fecha ISO como dd/mm/yyyy en un input de texto sin usar type="date"', () => {
    render(<DateField label="Fecha" value="2026-11-25" onChange={jest.fn()} />);

    const input = screen.getByLabelText('Fecha') as HTMLInputElement;
    expect(input.type).toBe('text');
    expect(input.value).toBe('25/11/2026');
  });

  it('notifica onChange en formato YYYY-MM-DD al escribir una fecha válida en dd/mm/yyyy', () => {
    const handleChange = jest.fn();
    render(<DateField label="Fecha" value="2026-11-25" onChange={handleChange} />);

    const input = screen.getByLabelText('Fecha');
    fireEvent.change(input, { target: { value: '02/12/2026' } });

    expect(handleChange).toHaveBeenCalledWith('2026-12-02');
  });

  it('permite abrir el calendario en español y seleccionar un día', async () => {
    const handleChange = jest.fn();
    render(<DateField label="Fecha" value="2026-12-02" onChange={handleChange} />);

    fireEvent.click(screen.getByRole('button', { name: /Abrir calendario de Fecha/i }));

    expect(screen.getByText(/Diciembre 2026/i)).toBeInTheDocument();
    expect(screen.getByText('Lun')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '15 de diciembre de 2026' }));

    expect(handleChange).toHaveBeenCalledWith('2026-12-15');
    await waitFor(() => {
      expect(screen.queryByText('Lun')).not.toBeInTheDocument();
    });
  });
});
