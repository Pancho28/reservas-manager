import { OperatingHourItemInput } from '@reservas/shared';

export interface IDayScheduleSummary {
  dayOfWeek: number;
  label: string;
  shifts: Array<{ index: number; shift: OperatingHourItemInput }>;
  activeCount: number;
  isDayOpen: boolean;
}

export const WEEK_DAYS_ORDERED: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 0, label: 'Domingo' },
];

const MAX_WEEKLY_SHIFTS = 28;

export function groupShiftsByWeekDay(shifts: OperatingHourItemInput[]): IDayScheduleSummary[] {
  return WEEK_DAYS_ORDERED.map((day) => {
    const dayShifts = shifts
      .map((shift, index) => ({ index, shift }))
      .filter((entry) => entry.shift.dayOfWeek === day.value)
      .sort((a, b) => a.shift.openTime.localeCompare(b.shift.openTime));

    const activeCount = dayShifts.filter((entry) => !entry.shift.isClosed).length;

    return {
      dayOfWeek: day.value,
      label: day.label,
      shifts: dayShifts,
      activeCount,
      isDayOpen: activeCount > 0,
    };
  });
}

export function buildSuggestedShiftForDay(
  dayOfWeek: number,
  existingDayShifts: OperatingHourItemInput[]
): OperatingHourItemInput {
  if (existingDayShifts.length === 0) {
    return {
      dayOfWeek,
      shiftName: 'Almuerzo',
      openTime: '12:00',
      closeTime: '15:00',
      slotDurationMinutes: 30,
      isClosed: false,
    };
  }

  if (existingDayShifts.length === 1) {
    return {
      dayOfWeek,
      shiftName: 'Cena',
      openTime: '19:00',
      closeTime: '22:00',
      slotDurationMinutes: 30,
      isClosed: false,
    };
  }

  return {
    dayOfWeek,
    shiftName: 'Turno Extra',
    openTime: '16:00',
    closeTime: '18:00',
    slotDurationMinutes: 30,
    isClosed: false,
  };
}

export function toggleDayClosedState(
  shifts: OperatingHourItemInput[],
  dayOfWeek: number,
  makeOpen: boolean
): OperatingHourItemInput[] {
  const hasDayShifts = shifts.some((shift) => shift.dayOfWeek === dayOfWeek);

  if (makeOpen && !hasDayShifts) {
    return [...shifts, buildSuggestedShiftForDay(dayOfWeek, [])];
  }

  return shifts.map((shift) =>
    shift.dayOfWeek === dayOfWeek ? { ...shift, isClosed: !makeOpen } : shift
  );
}

export function copyDayShiftsToTargetDays(
  shifts: OperatingHourItemInput[],
  sourceDayOfWeek: number,
  targetDays: number[]
): OperatingHourItemInput[] {
  const sourceShifts = shifts.filter((shift) => shift.dayOfWeek === sourceDayOfWeek);
  const validTargets = targetDays.filter((day) => day !== sourceDayOfWeek);

  if (sourceShifts.length === 0 || validTargets.length === 0) {
    return shifts;
  }

  const targetSet = new Set(validTargets);
  const preservedShifts = shifts.filter((shift) => !targetSet.has(shift.dayOfWeek));
  const clonedShifts = validTargets.flatMap((targetDay) =>
    sourceShifts.map((shift) => ({ ...shift, dayOfWeek: targetDay }))
  );

  return [...preservedShifts, ...clonedShifts].slice(0, MAX_WEEKLY_SHIFTS);
}
