import { TableStatusEnum } from '@reservas/shared';
import { applyUpdatedTablesToLayout } from './useFloorPlan';

describe('useFloorPlan helpers', () => {
  describe('applyUpdatedTablesToLayout', () => {
    it('debe retornar undefined cuando el layout en caché es undefined', () => {
      expect(applyUpdatedTablesToLayout(undefined, [])).toBeUndefined();
    });

    it('debe actualizar coordenadas de las mesas modificadas conservando el resto del layout', () => {
      const currentLayout = {
        restaurantId: 'rest-1',
        date: '2026-11-30',
        zones: [
          {
            id: 'zone-1',
            restaurantId: 'rest-1',
            name: 'Terraza',
            displayOrder: 1,
            tables: [
              {
                id: 't1-id',
                restaurantId: 'rest-1',
                zoneId: 'zone-1',
                identifier: 'T1',
                capacity: 4,
                gridX: 150,
                gridY: 200,
                status: TableStatusEnum.OCCUPIED,
                isActive: true,
                currentReservation: {
                  id: 'res-1',
                  partySize: 4,
                  customerName: 'Ana Pérez',
                  startTime: '20:00:00',
                  status: 'CONFIRMED',
                },
              },
              {
                id: 't2-id',
                restaurantId: 'rest-1',
                zoneId: 'zone-1',
                identifier: 'T2',
                capacity: 2,
                gridX: 300,
                gridY: 200,
                status: TableStatusEnum.AVAILABLE,
                isActive: true,
                currentReservation: null,
              },
            ],
          },
        ],
      } as Parameters<typeof applyUpdatedTablesToLayout>[0];

      const updated = applyUpdatedTablesToLayout(currentLayout, [
        {
          id: 't1-id',
          restaurantId: 'rest-1',
          zoneId: 'zone-1',
          identifier: 'T1',
          capacity: 4,
          gridX: 420,
          gridY: 500,
          status: TableStatusEnum.AVAILABLE,
          isActive: true,
        },
      ]);

      const t1 = updated?.zones[0].tables[0];
      const t2 = updated?.zones[0].tables[1];
      expect(t1?.gridX).toBe(420);
      expect(t1?.gridY).toBe(500);
      expect(t1?.status).toBe(TableStatusEnum.OCCUPIED);
      expect(t1?.currentReservation?.customerName).toBe('Ana Pérez');
      expect(t2?.gridX).toBe(300);
      expect(t2?.gridY).toBe(200);
    });
  });
});
