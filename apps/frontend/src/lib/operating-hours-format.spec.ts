import { IOperatingHours } from '@reservas/shared';
import { groupOperatingHoursForDisplay } from './operating-hours-format';

function makeHour(
  id: string,
  dayOfWeek: number,
  shiftName: string,
  openTime: string,
  closeTime: string,
  isClosed = false
): IOperatingHours {
  return {
    id,
    restaurantId: 'rest-1',
    dayOfWeek,
    shiftName,
    openTime,
    closeTime,
    slotDurationMinutes: 90,
    isClosed,
  };
}

describe('groupOperatingHoursForDisplay', () => {
  it('retorna lista vacía cuando no hay horarios configurados', () => {
    expect(groupOperatingHoursForDisplay([])).toEqual([]);
  });

  it('agrupa días consecutivos iguales en "Lunes a Viernes" y fines de semana cerrados en "Sábado y Domingo"', () => {
    const hours: IOperatingHours[] = [
      ...[1, 2, 3, 4, 5].flatMap((day) => [
        makeHour(`a-${day}`, day, 'Almuerzo', '12:00:00', '16:00:00'),
        makeHour(`c-${day}`, day, 'Cena', '19:00:00', '23:00:00'),
      ]),
      makeHour('sat', 6, 'General', '12:00:00', '23:00:00', true),
      makeHour('sun', 0, 'General', '12:00:00', '23:00:00', true),
    ];

    const grouped = groupOperatingHoursForDisplay(hours, 3);

    expect(grouped).toHaveLength(2);
    expect(grouped[0]).toEqual({
      key: '1-2-3-4-5',
      dayLabel: 'Lunes a Viernes',
      days: [1, 2, 3, 4, 5],
      isClosed: false,
      shifts: [
        { shiftName: 'Almuerzo', timeRange: '12:00 - 16:00' },
        { shiftName: 'Cena', timeRange: '19:00 - 23:00' },
      ],
      includesToday: true,
    });
    expect(grouped[1]).toEqual({
      key: '6-0',
      dayLabel: 'Sábado y Domingo',
      days: [6, 0],
      isClosed: true,
      shifts: [],
      includesToday: false,
    });
  });

  it('mantiene días individuales cuando los horarios difieren y marca includesToday', () => {
    const hours: IOperatingHours[] = [
      makeHour('mon', 1, 'Almuerzo', '12:00:00', '15:00:00'),
      makeHour('tue', 2, 'Cena', '18:30:00', '22:30:00'),
    ];

    const grouped = groupOperatingHoursForDisplay(hours, 2);

    expect(grouped).toHaveLength(2);
    expect(grouped[0].dayLabel).toBe('Lunes');
    expect(grouped[0].includesToday).toBe(false);
    expect(grouped[1].dayLabel).toBe('Martes');
    expect(grouped[1].includesToday).toBe(true);
  });
});
