import {
  buildMonthCalendarDays,
  formatIsoDateToDisplay,
  getTodayIsoDate,
  parseDisplayDateToIso,
} from './date-utils';

describe('date-utils', () => {
  describe('formatIsoDateToDisplay', () => {
    it('debe convertir fechas YYYY-MM-DD y timestamps ISO a dd/mm/yyyy', () => {
      expect(formatIsoDateToDisplay('2026-12-02')).toBe('02/12/2026');
      expect(formatIsoDateToDisplay('2026-01-09T14:30:00.000Z')).toBe('09/01/2026');
    });

    it('debe retornar string vacío o entrada original segura cuando el formato es inválido', () => {
      expect(formatIsoDateToDisplay('')).toBe('');
      expect(formatIsoDateToDisplay('fecha-invalida')).toBe('fecha-invalida');
    });
  });

  describe('parseDisplayDateToIso', () => {
    it('debe convertir dd/mm/yyyy válido a YYYY-MM-DD', () => {
      expect(parseDisplayDateToIso('02/12/2026')).toBe('2026-12-02');
      expect(parseDisplayDateToIso('29/02/2024')).toBe('2024-02-29');
    });

    it('debe rechazar fechas inexistentes o en formato mm/dd/yyyy inválido', () => {
      expect(parseDisplayDateToIso('31/02/2026')).toBeNull();
      expect(parseDisplayDateToIso('12/25/2026')).toBeNull();
      expect(parseDisplayDateToIso('2026-12-02')).toBeNull();
    });
  });

  describe('getTodayIsoDate', () => {
    it('debe usar la fecha local y no adelantarse al día siguiente en horas de la noche', () => {
      const localLateNight = new Date(2026, 11, 2, 23, 30, 0);
      expect(getTodayIsoDate(localLateNight)).toBe('2026-12-02');
    });
  });

  describe('buildMonthCalendarDays', () => {
    it('debe generar semanas completas de Lunes a Domingo para diciembre 2026', () => {
      const days = buildMonthCalendarDays(2026, 11);
      expect(days.length % 7).toBe(0);
      expect(days.some((d) => d.iso === '2026-12-02' && d.inCurrentMonth)).toBe(true);
      expect(days.some((d) => d.iso === '2026-12-31' && d.inCurrentMonth)).toBe(true);
    });
  });
});
