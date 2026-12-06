import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OperatingHours, ReservationStatus } from '@prisma/client';
import {
  IAvailabilityShift,
  IAvailabilitySlot,
  IOperatingHoursConfigResponse,
  IRestaurantAvailabilityResponse,
} from '@reservas/shared';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AvailabilityQueryDto,
  OperatingHourItemDto,
  UpsertOperatingHoursDto,
} from './dto/pacing-engine.dto';

const PACING_WINDOW_MINUTES = 30;
const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = [
  ReservationStatus.PENDING,
  ReservationStatus.CONFIRMED,
  ReservationStatus.ATTENDED,
];

function timeToMinutes(time: string): number {
  const [hoursStr, minutesStr] = time.split(':');
  return parseInt(hoursStr, 10) * 60 + parseInt(minutesStr, 10);
}

function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60).toString().padStart(2, '0');
  const minutes = (totalMinutes % 60).toString().padStart(2, '0');
  return `${hours}:${minutes}:00`;
}

function normalizeTimeString(time: string): string {
  return time.length === 5 ? `${time}:00` : time;
}

function resolveStepMinutes(slotDurationMinutes: number): number {
  return slotDurationMinutes === 60 ? 60 : PACING_WINDOW_MINUTES;
}

function parseUtcDate(dateStr: string): Date {
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(dateStr)) {
    throw new BadRequestException('La fecha solicitada no es válida.');
  }
  return parsed;
}

function validateShiftsConsistency(shifts: OperatingHourItemDto[]): void {
  const byDay = new Map<number, Array<{ openMin: number; closeMin: number }>>();

  for (const shift of shifts) {
    if (shift.isClosed) continue;
    const openMin = timeToMinutes(shift.openTime);
    const closeMin = timeToMinutes(shift.closeTime);
    if (openMin >= closeMin) {
      throw new BadRequestException('La hora de cierre debe ser posterior a la hora de apertura.');
    }
    const dayShifts = byDay.get(shift.dayOfWeek) || [];
    dayShifts.push({ openMin, closeMin });
    byDay.set(shift.dayOfWeek, dayShifts);
  }

  for (const dayShifts of byDay.values()) {
    const sorted = [...dayShifts].sort((a, b) => a.openMin - b.openMin);
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i - 1].closeMin > sorted[i].openMin) {
        throw new BadRequestException(
          'Los turnos activos de un mismo día no pueden solaparse en horario.'
        );
      }
    }
  }
}

function buildShiftSlots(
  shift: OperatingHours,
  reservations: Array<{ startTime: string; partySize: number }>,
  maxPaxPerSlot: number,
  partySize: number
): IAvailabilitySlot[] {
  const openMin = timeToMinutes(shift.openTime);
  const closeMin = timeToMinutes(shift.closeTime);
  const step = resolveStepMinutes(shift.slotDurationMinutes);
  const slots: IAvailabilitySlot[] = [];

  for (let current = openMin; current + PACING_WINDOW_MINUTES <= closeMin; current += step) {
    const occupiedPax = reservations.reduce((acc, reservation) => {
      const resMin = timeToMinutes(reservation.startTime);
      const isInWindow = resMin >= current && resMin < current + PACING_WINDOW_MINUTES;
      return isInWindow ? acc + reservation.partySize : acc;
    }, 0);

    const remainingPax = Math.max(0, maxPaxPerSlot - occupiedPax);
    slots.push({
      time: minutesToTime(current),
      available: remainingPax >= partySize,
      remainingPax,
    });
  }

  return slots;
}

@Injectable()
export class PacingEngineService {
  constructor(private readonly prisma: PrismaService) {}

  async getRestaurantAvailability(
    slug: string,
    query: AvailabilityQueryDto
  ): Promise<IRestaurantAvailabilityResponse> {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { slug },
      include: { city: true },
    });

    if (!restaurant || !restaurant.isActive || !restaurant.city.isActive) {
      throw new NotFoundException('Restaurante no disponible.');
    }

    const targetDate = parseUtcDate(query.date);
    const dayOfWeek = targetDate.getUTCDay();

    const [operatingHours, reservations] = await Promise.all([
      this.prisma.operatingHours.findMany({
        where: { restaurantId: restaurant.id, dayOfWeek, isClosed: false },
        orderBy: { openTime: 'asc' },
      }),
      this.prisma.reservation.findMany({
        where: {
          restaurantId: restaurant.id,
          reservationDate: targetDate,
          status: { in: ACTIVE_RESERVATION_STATUSES },
        },
        select: { startTime: true, partySize: true },
      }),
    ]);

    const shifts: IAvailabilityShift[] = operatingHours.map((shift) => ({
      shiftName: shift.shiftName,
      slots: buildShiftSlots(shift, reservations, restaurant.maxPaxPerSlot, query.partySize),
    }));

    return {
      restaurantId: restaurant.id,
      date: query.date,
      partySize: query.partySize,
      maxPaxPerSlot: restaurant.maxPaxPerSlot,
      shifts,
    };
  }

  async getOperatingHoursConfig(restaurantId: string): Promise<IOperatingHoursConfigResponse> {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        operatingHours: {
          orderBy: [{ dayOfWeek: 'asc' }, { openTime: 'asc' }],
        },
      },
    });

    if (!restaurant) {
      throw new NotFoundException('El restaurante especificado no existe.');
    }

    return {
      restaurantId: restaurant.id,
      maxPaxPerSlot: restaurant.maxPaxPerSlot,
      operatingHours: restaurant.operatingHours,
    };
  }

  async replaceOperatingHoursConfig(
    restaurantId: string,
    dto: UpsertOperatingHoursDto
  ): Promise<IOperatingHoursConfigResponse> {
    validateShiftsConsistency(dto.shifts);

    const existing = await this.prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!existing) {
      throw new NotFoundException('El restaurante especificado no existe.');
    }

    await this.prisma.$transaction(async (tx) => {
      if (dto.maxPaxPerSlot !== undefined) {
        await tx.restaurant.update({
          where: { id: restaurantId },
          data: { maxPaxPerSlot: dto.maxPaxPerSlot },
        });
      }

      await tx.operatingHours.deleteMany({ where: { restaurantId } });

      if (dto.shifts.length > 0) {
        await tx.operatingHours.createMany({
          data: dto.shifts.map((shift) => ({
            restaurantId,
            dayOfWeek: shift.dayOfWeek,
            shiftName: shift.shiftName.trim(),
            openTime: normalizeTimeString(shift.openTime),
            closeTime: normalizeTimeString(shift.closeTime),
            slotDurationMinutes: shift.slotDurationMinutes ?? PACING_WINDOW_MINUTES,
            isClosed: shift.isClosed ?? false,
          })),
        });
      }
    });

    return this.getOperatingHoursConfig(restaurantId);
  }
}
