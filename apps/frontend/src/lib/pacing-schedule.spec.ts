import { OperatingHourItemInput } from '@reservas/shared';
import {
  buildSuggestedShiftForDay,
  copyDayShiftsToTargetDays,
  groupShiftsByWeekDay,
  toggleDayClosedState,
  WEEK_DAYS_ORDERED,
} from './pacing-schedule';

const SAMPLE_LUNCH: OperatingHourItemInput = {
  dayOfWeek: 5,
  shiftName: 'Almuerzo',
  openTime: '12:00:00',
  closeTime: '15:00:00',
  slotDurationMinutes: 30,
  isClosed: false,
};

const SAMPLE_DINNER: OperatingHourItemInput = {
  dayOfWeek: 5,
  shiftName: 'Cena',
  openTime: '19:00:00',
  closeTime: '22:00:00',
  slotDurationMinutes: 30,
  isClosed: false,
};

describe('pacing-schedule', () => {
  describe('groupShiftsByWeekDay', () => {
    it('debe devolver los 7 días ordenados de Lunes (1) a Domingo (0) y ordenar los turnos por openTime', () => {
      const grouped = groupShiftsByWeekDay([SAMPLE_DINNER, SAMPLE_LUNCH]);

      expect(WEEK_DAYS_ORDERED.map((d) => d.value)).toEqual([1, 2, 3, 4, 5, 6, 0]);
      expect(grouped).toHaveLength(7);
      expect(grouped[0].label).toBe('Lunes');
      expect(grouped[0].isDayOpen).toBe(false);
      expect(grouped[6].label).toBe('Domingo');

      const friday = grouped.find((item) => item.dayOfWeek === 5);
      expect(friday?.isDayOpen).toBe(true);
      expect(friday?.activeCount).toBe(2);
      expect(friday?.shifts.map((s) => s.shift.shiftName)).toEqual(['Almuerzo', 'Cena']);
    });

    it('debe marcar isDayOpen en false cuando todos los turnos del día están cerrados', () => {
      const grouped = groupShiftsByWeekDay([{ ...SAMPLE_LUNCH, isClosed: true }]);
      const friday = grouped.find((item) => item.dayOfWeek === 5);

      expect(friday?.activeCount).toBe(0);
      expect(friday?.isDayOpen).toBe(false);
    });
  });

  describe('buildSuggestedShiftForDay', () => {
    it('debe sugerir Almuerzo en día vacío, Cena con 1 turno y Turno Extra con 2+', () => {
      expect(buildSuggestedShiftForDay(1, [])).toEqual({
        dayOfWeek: 1,
        shiftName: 'Almuerzo',
        openTime: '12:00',
        closeTime: '15:00',
        slotDurationMinutes: 30,
        isClosed: false,
      });

      expect(buildSuggestedShiftForDay(5, [SAMPLE_LUNCH])).toEqual({
        dayOfWeek: 5,
        shiftName: 'Cena',
        openTime: '19:00',
        closeTime: '22:00',
        slotDurationMinutes: 30,
        isClosed: false,
      });

      expect(buildSuggestedShiftForDay(5, [SAMPLE_LUNCH, SAMPLE_DINNER])).toEqual({
        dayOfWeek: 5,
        shiftName: 'Turno Extra',
        openTime: '16:00',
        closeTime: '18:00',
        slotDurationMinutes: 30,
        isClosed: false,
      });
    });
  });

  describe('toggleDayClosedState', () => {
    it('debe cerrar y reabrir todos los turnos de un día existente', () => {
      const closed = toggleDayClosedState([SAMPLE_LUNCH, SAMPLE_DINNER], 5, false);
      expect(closed.every((s) => s.isClosed)).toBe(true);

      const reopened = toggleDayClosedState(closed, 5, true);
      expect(reopened.every((s) => !s.isClosed)).toBe(true);
    });

    it('debe crear el turno sugerido abierto al abrir un día sin turnos', () => {
      const updated = toggleDayClosedState([SAMPLE_LUNCH], 1, true);
      const mondayShifts = updated.filter((s) => s.dayOfWeek === 1);

      expect(mondayShifts).toHaveLength(1);
      expect(mondayShifts[0].shiftName).toBe('Almuerzo');
      expect(mondayShifts[0].isClosed).toBe(false);
    });
  });

  describe('copyDayShiftsToTargetDays', () => {
    it('debe clonar los turnos del día origen a los días destino reemplazando turnos previos', () => {
      const existingSaturday: OperatingHourItemInput = {
        dayOfWeek: 6,
        shiftName: 'Brunch',
        openTime: '10:00:00',
        closeTime: '13:00:00',
        slotDurationMinutes: 60,
        isClosed: false,
      };

      const result = copyDayShiftsToTargetDays([SAMPLE_LUNCH, SAMPLE_DINNER, existingSaturday], 5, [6, 0]);

      const satShifts = result.filter((s) => s.dayOfWeek === 6);
      const sunShifts = result.filter((s) => s.dayOfWeek === 0);
      expect(satShifts.map((s) => s.shiftName)).toEqual(['Almuerzo', 'Cena']);
      expect(sunShifts.map((s) => s.shiftName)).toEqual(['Almuerzo', 'Cena']);
    });
  });
});
