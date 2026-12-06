import { TableStatusEnum } from '../enums/table-status.enum.js';
import {
  checkInReservationSchema,
  createTableSchema,
  createZoneSchema,
  floorLayoutQuerySchema,
  updateTableSchema,
  updateTableStatusSchema,
  updateZoneSchema,
} from './floor-plan.schema.js';

describe('floor-plan.schema', () => {
  const validZoneId = 'c1f7a290-75d1-4cb3-91ea-02a83e020001';
  const validTableId = 'd2f7a290-75d1-4cb3-91ea-02a83e020002';

  it('debe validar creación y actualización de zonas operativas', () => {
    const valid = createZoneSchema.safeParse({
      name: 'Terraza Exterior',
      displayOrder: 1,
    });
    expect(valid.success).toBe(true);

    const invalidShort = createZoneSchema.safeParse({ name: 'A', displayOrder: 0 });
    expect(invalidShort.success).toBe(false);

    const partialUpdate = updateZoneSchema.safeParse({ name: 'Salón VIP' });
    expect(partialUpdate.success).toBe(true);
  });

  it('debe validar creación y edición de mesas con coordenadas 2D (0..1000)', () => {
    const validTable = createTableSchema.safeParse({
      zoneId: validZoneId,
      identifier: 'T1',
      capacity: 4,
      gridX: 250,
      gridY: 400,
    });
    expect(validTable.success).toBe(true);

    const outOfBounds = createTableSchema.safeParse({
      zoneId: validZoneId,
      identifier: 'T2',
      capacity: 4,
      gridX: 1200,
      gridY: -10,
    });
    expect(outOfBounds.success).toBe(false);

    const validUpdate = updateTableSchema.safeParse({
      capacity: 6,
      isActive: false,
    });
    expect(validUpdate.success).toBe(true);
  });

  it('debe validar estados de mesa, query del layout y check-in', () => {
    expect(
      updateTableStatusSchema.safeParse({ status: TableStatusEnum.OCCUPIED }).success
    ).toBe(true);
    expect(
      updateTableStatusSchema.safeParse({ status: 'INVALID' }).success
    ).toBe(false);

    expect(
      floorLayoutQuerySchema.safeParse({ date: '2026-11-20', includeInactive: 'true' }).success
    ).toBe(true);
    expect(
      floorLayoutQuerySchema.safeParse({ date: '20-11-2026' }).success
    ).toBe(false);

    expect(checkInReservationSchema.safeParse({ tableId: validTableId }).success).toBe(true);
    expect(checkInReservationSchema.safeParse({}).success).toBe(true);
    expect(checkInReservationSchema.safeParse({ tableId: 'no-uuid' }).success).toBe(false);
  });
});
