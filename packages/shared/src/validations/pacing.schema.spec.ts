import {
  availabilityQuerySchema,
  operatingHourItemSchema,
  upsertOperatingHoursSchema,
} from './pacing.schema';

describe('pacing.schema', () => {
  describe('availabilityQuerySchema', () => {
    it('debe validar fecha YYYY-MM-DD y convertir partySize a entero positivo', () => {
      const parsed = availabilityQuerySchema.parse({
        date: '2026-11-20',
        partySize: '4',
      });

      expect(parsed).toEqual({
        date: '2026-11-20',
        partySize: 4,
      });
    });

    it('debe rechazar fechas con formato inválido o partySize fuera de rango', () => {
      expect(() =>
        availabilityQuerySchema.parse({ date: '20-11-2026', partySize: 4 })
      ).toThrow();
      expect(() =>
        availabilityQuerySchema.parse({ date: '2026-11-20', partySize: 0 })
      ).toThrow();
      expect(() =>
        availabilityQuerySchema.parse({ date: '2026-11-20', partySize: 31 })
      ).toThrow();
    });
  });

  describe('operatingHourItemSchema', () => {
    it('debe normalizar openTime y closeTime a formato HH:mm:00', () => {
      const parsed = operatingHourItemSchema.parse({
        dayOfWeek: 5,
        shiftName: 'Almuerzo',
        openTime: '12:00',
        closeTime: '15:30',
        slotDurationMinutes: 30,
        isClosed: false,
      });

      expect(parsed.openTime).toBe('12:00:00');
      expect(parsed.closeTime).toBe('15:30:00');
    });

    it('debe rechazar un turno abierto donde closeTime es menor o igual a openTime', () => {
      const result = operatingHourItemSchema.safeParse({
        dayOfWeek: 5,
        shiftName: 'Almuerzo',
        openTime: '15:00',
        closeTime: '14:00',
        slotDurationMinutes: 30,
        isClosed: false,
      });

      expect(result.success).toBe(false);
    });
  });

  describe('upsertOperatingHoursSchema', () => {
    it('debe aceptar múltiples turnos en el mismo día sin solapamiento', () => {
      const parsed = upsertOperatingHoursSchema.parse({
        maxPaxPerSlot: 25,
        shifts: [
          {
            dayOfWeek: 5,
            shiftName: 'Almuerzo',
            openTime: '12:00',
            closeTime: '15:00',
            slotDurationMinutes: 30,
            isClosed: false,
          },
          {
            dayOfWeek: 5,
            shiftName: 'Cena',
            openTime: '19:00',
            closeTime: '22:00',
            slotDurationMinutes: 30,
            isClosed: false,
          },
        ],
      });

      expect(parsed.maxPaxPerSlot).toBe(25);
      expect(parsed.shifts).toHaveLength(2);
    });

    it('debe rechazar turnos activos solapados en el mismo día de la semana', () => {
      const result = upsertOperatingHoursSchema.safeParse({
        maxPaxPerSlot: 25,
        shifts: [
          {
            dayOfWeek: 5,
            shiftName: 'Almuerzo',
            openTime: '12:00',
            closeTime: '16:00',
            slotDurationMinutes: 30,
            isClosed: false,
          },
          {
            dayOfWeek: 5,
            shiftName: 'Cena',
            openTime: '15:00',
            closeTime: '19:00',
            slotDurationMinutes: 30,
            isClosed: false,
          },
        ],
      });

      expect(result.success).toBe(false);
    });
  });
});
