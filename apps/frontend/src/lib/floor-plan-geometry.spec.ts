import {
  clampGridCoord,
  clientPointToGridCoords,
  computeDefaultTablePosition,
  suggestNextTableIdentifier,
} from './floor-plan-geometry';

describe('floor-plan-geometry', () => {
  describe('clampGridCoord', () => {
    it('debe redondear a entero y acotar dentro de [80, 920]', () => {
      expect(clampGridCoord(250.6)).toBe(251);
      expect(clampGridCoord(12)).toBe(80);
      expect(clampGridCoord(995)).toBe(920);
      expect(clampGridCoord(500)).toBe(500);
    });
  });

  describe('clientPointToGridCoords', () => {
    it('debe convertir coordenadas del puntero proporcionalmente a escala 0-1000 con clamp [80, 920]', () => {
      const bounds = { left: 100, top: 50, width: 1000, height: 500 };

      expect(clientPointToGridCoords(520, 300, bounds)).toEqual({
        gridX: 420,
        gridY: 500,
      });
      expect(clientPointToGridCoords(100, 50, bounds)).toEqual({
        gridX: 80,
        gridY: 80,
      });
      expect(clientPointToGridCoords(1200, 700, bounds)).toEqual({
        gridX: 920,
        gridY: 920,
      });
    });

    it('debe retornar posición de respaldo { gridX: 200, gridY: 200 } si el contenedor no tiene dimensiones válidas', () => {
      expect(clientPointToGridCoords(300, 200, { left: 0, top: 0, width: 0, height: 400 })).toEqual({
        gridX: 200,
        gridY: 200,
      });
      expect(clientPointToGridCoords(300, 200, { left: 0, top: 0, width: 800, height: 0 })).toEqual({
        gridX: 200,
        gridY: 200,
      });
    });
  });

  describe('computeDefaultTablePosition', () => {
    it('debe retornar la primera ranura { gridX: 160, gridY: 180 } cuando no hay mesas', () => {
      expect(computeDefaultTablePosition([])).toEqual({ gridX: 160, gridY: 180 });
    });

    it('debe evitar superponer una mesa existente y elegir la siguiente ranura libre', () => {
      const existing = [{ gridX: 160, gridY: 180 }];
      expect(computeDefaultTablePosition(existing)).toEqual({ gridX: 320, gridY: 180 });
    });
  });

  describe('suggestNextTableIdentifier', () => {
    it('debe continuar el prefijo y secuencia numérica existente en la zona', () => {
      const zoneTables = [{ identifier: 'T1' }, { identifier: 'T2' }];
      expect(suggestNextTableIdentifier('Terraza Exterior', zoneTables, zoneTables)).toBe('T3');
    });

    it('debe usar la inicial normalizada de la zona cuando la zona está vacía', () => {
      expect(suggestNextTableIdentifier('Entrada', [], [{ identifier: 'T1' }])).toBe('E1');
      expect(suggestNextTableIdentifier('Salón', [], [{ identifier: 'T1' }])).toBe('S1');
    });

    it('debe evitar colisiones globales en el mismo restaurante con otras zonas', () => {
      expect(suggestNextTableIdentifier('Salón Principal', [], [{ identifier: 'S1' }])).toBe('S2');
      expect(
        suggestNextTableIdentifier('Barra', [{ identifier: 'B1' }], [{ identifier: 'B1' }, { identifier: 'B2' }])
      ).toBe('B3');
    });
  });
});
