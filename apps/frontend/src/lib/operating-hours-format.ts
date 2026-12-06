import { IOperatingHours } from '@reservas/shared';

export interface IFormattedShiftItem {
  shiftName: string;
  timeRange: string;
}

export interface IGroupedOperatingHoursRow {
  key: string;
  dayLabel: string;
  days: number[];
  isClosed: boolean;
  shifts: IFormattedShiftItem[];
  includesToday: boolean;
}

interface IDaySummary {
  day: number;
  isClosed: boolean;
  shifts: IFormattedShiftItem[];
  signature: string;
}

const WEEK_ORDER: number[] = [1, 2, 3, 4, 5, 6, 0];

const DAY_NAMES: Record<number, string> = {
  0: 'Domingo',
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
};

function formatTimeRange(openTime: string, closeTime: string): string {
  return `${openTime.slice(0, 5)} - ${closeTime.slice(0, 5)}`;
}

function formatDaysRangeLabel(days: number[]): string {
  const first = DAY_NAMES[days[0]] ?? `Día ${days[0]}`;
  if (days.length === 1) return first;
  const last = DAY_NAMES[days[days.length - 1]] ?? `Día ${days[days.length - 1]}`;
  if (days.length === 2) return `${first} y ${last}`;
  return `${first} a ${last}`;
}

function buildDaySummary(day: number, entries: IOperatingHours[]): IDaySummary {
  const openShifts = entries
    .filter((entry) => !entry.isClosed)
    .sort((a, b) => a.openTime.localeCompare(b.openTime))
    .map((entry) => ({
      shiftName: entry.shiftName,
      timeRange: formatTimeRange(entry.openTime, entry.closeTime),
    }));

  if (openShifts.length === 0) {
    return { day, isClosed: true, shifts: [], signature: 'CLOSED' };
  }

  const signature = openShifts.map((shift) => `${shift.shiftName}|${shift.timeRange}`).join(';');
  return { day, isClosed: false, shifts: openShifts, signature };
}

function toGroupedRow(
  summaries: IDaySummary[],
  todayDayOfWeek?: number
): IGroupedOperatingHoursRow {
  const days = summaries.map((item) => item.day);
  const first = summaries[0];
  return {
    key: days.join('-'),
    dayLabel: formatDaysRangeLabel(days),
    days,
    isClosed: first.isClosed,
    shifts: first.shifts,
    includesToday: todayDayOfWeek !== undefined && days.includes(todayDayOfWeek),
  };
}

export function groupOperatingHoursForDisplay(
  hours: IOperatingHours[],
  todayDayOfWeek?: number
): IGroupedOperatingHoursRow[] {
  if (hours.length === 0) return [];

  const byDay = new Map<number, IOperatingHours[]>();
  for (const item of hours) {
    const bucket = byDay.get(item.dayOfWeek) ?? [];
    bucket.push(item);
    byDay.set(item.dayOfWeek, bucket);
  }

  const orderedSummaries = WEEK_ORDER.filter((day) => byDay.has(day)).map((day) =>
    buildDaySummary(day, byDay.get(day) ?? [])
  );

  const groupedBuckets: IDaySummary[][] = [];
  for (const summary of orderedSummaries) {
    const previousGroup = groupedBuckets[groupedBuckets.length - 1];
    if (previousGroup && previousGroup[0].signature === summary.signature) {
      previousGroup.push(summary);
    } else {
      groupedBuckets.push([summary]);
    }
  }

  return groupedBuckets.map((bucket) => toGroupedRow(bucket, todayDayOfWeek));
}
