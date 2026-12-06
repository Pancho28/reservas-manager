import { z } from 'zod';

const TIME_FORMAT_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const DATE_FORMAT_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_SLOT_DURATIONS = [30, 60, 90] as const;

function normalizeTimeFormat(value: string): string {
  return value.length === 5 ? `${value}:00` : value;
}

function hasOverlappingActiveShifts(
  shifts: Array<{ dayOfWeek: number; openTime: string; closeTime: string; isClosed: boolean }>
): boolean {
  const byDay = new Map<number, Array<{ openTime: string; closeTime: string }>>();

  for (const shift of shifts) {
    if (shift.isClosed) continue;
    const list = byDay.get(shift.dayOfWeek) || [];
    list.push({ openTime: shift.openTime, closeTime: shift.closeTime });
    byDay.set(shift.dayOfWeek, list);
  }

  for (const dayShifts of byDay.values()) {
    const sorted = [...dayShifts].sort((a, b) => a.openTime.localeCompare(b.openTime));
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i - 1].closeTime > sorted[i].openTime) {
        return true;
      }
    }
  }

  return false;
}

export const availabilityQuerySchema = z.object({
  date: z.string().regex(DATE_FORMAT_REGEX, 'El formato de fecha debe ser YYYY-MM-DD'),
  partySize: z.coerce
    .number()
    .int('La cantidad de comensales debe ser un número entero')
    .min(1, 'El grupo mínimo es de 1 persona')
    .max(30, 'El grupo máximo online es de 30 personas'),
});

export const operatingHourItemSchema = z
  .object({
    dayOfWeek: z.number().int().min(0, 'Día inválido').max(6, 'Día inválido'),
    shiftName: z
      .string()
      .trim()
      .min(2, 'El nombre del turno debe tener al menos 2 caracteres')
      .max(50, 'Máximo 50 caracteres'),
    openTime: z.string().regex(TIME_FORMAT_REGEX, 'Hora de apertura inválida').transform(normalizeTimeFormat),
    closeTime: z.string().regex(TIME_FORMAT_REGEX, 'Hora de cierre inválida').transform(normalizeTimeFormat),
    slotDurationMinutes: z
      .number()
      .int()
      .refine(
        (val) => ALLOWED_SLOT_DURATIONS.includes(val as (typeof ALLOWED_SLOT_DURATIONS)[number]),
        'La duración del bloque debe ser 30, 60 o 90 minutos'
      )
      .default(30),
    isClosed: z.boolean().default(false),
  })
  .refine((item) => item.isClosed || item.openTime < item.closeTime, {
    message: 'La hora de cierre debe ser posterior a la hora de apertura',
    path: ['closeTime'],
  });

export const upsertOperatingHoursSchema = z
  .object({
    maxPaxPerSlot: z
      .number()
      .int('El aforo debe ser un número entero')
      .min(1, 'El aforo mínimo es 1')
      .max(500, 'El aforo máximo es 500')
      .optional(),
    shifts: z.array(operatingHourItemSchema).max(28, 'Máximo 28 turnos por semana'),
  })
  .superRefine((data, ctx) => {
    if (hasOverlappingActiveShifts(data.shifts)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Los turnos activos de un mismo día no pueden solaparse en horario',
        path: ['shifts'],
      });
    }
  });

export type AvailabilityQueryInput = z.infer<typeof availabilityQuerySchema>;
export type OperatingHourItemInput = z.infer<typeof operatingHourItemSchema>;
export type UpsertOperatingHoursInput = z.infer<typeof upsertOperatingHoursSchema>;
