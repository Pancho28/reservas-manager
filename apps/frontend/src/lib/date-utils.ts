export const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export const WEEKDAY_HEADERS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

export interface ICalendarDayCell {
  iso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  ariaLabel: string;
}

const ISO_DATE_PREFIX_REGEX = /^(\d{4})-(\d{2})-(\d{2})/;
const DISPLAY_DATE_REGEX = /^(\d{2})\/(\d{2})\/(\d{4})$/;

function toIsoFromParts(year: number, monthZeroBased: number, day: number): string {
  const yyyy = String(year).padStart(4, '0');
  const mm = String(monthZeroBased + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatIsoDateToDisplay(isoDate?: string | null): string {
  if (!isoDate) return '';
  const match = isoDate.trim().match(ISO_DATE_PREFIX_REGEX);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function parseDisplayDateToIso(displayDate: string): string | null {
  const match = displayDate.trim().match(DISPLAY_DATE_REGEX);
  if (!match) return null;

  const day = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const year = Number.parseInt(match[3], 10);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  const isExactCalendarDate =
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day;

  return isExactCalendarDate ? toIsoFromParts(year, month - 1, day) : null;
}

export function getTodayIsoDate(now: Date = new Date()): string {
  return toIsoFromParts(now.getFullYear(), now.getMonth(), now.getDate());
}

export function buildMonthCalendarDays(year: number, monthZeroBased: number): ICalendarDayCell[] {
  const firstDayOfMonth = new Date(year, monthZeroBased, 1);
  const mondayStartOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate();
  const totalCells = Math.ceil((mondayStartOffset + daysInMonth) / 7) * 7;

  const cells: ICalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(year, monthZeroBased, i - mondayStartOffset + 1);
    const cellYear = cellDate.getFullYear();
    const cellMonth = cellDate.getMonth();
    const cellDay = cellDate.getDate();
    cells.push({
      iso: toIsoFromParts(cellYear, cellMonth, cellDay),
      dayNumber: cellDay,
      inCurrentMonth: cellYear === year && cellMonth === monthZeroBased,
      ariaLabel: `${cellDay} de ${MONTH_NAMES_ES[cellMonth].toLowerCase()} de ${cellYear}`,
    });
  }
  return cells;
}
