import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma, ReservationStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import {
  ICancelReservationResponse,
  ICreateReservationResponse,
  IGuestReservationLookupResponse,
  IManageReservationDetail,
  IReservationDetail,
  ReservationStatusEnum,
} from '@reservas/shared';
import { PrismaService } from '../../prisma/prisma.service';
import {
  IReviewDispatchQueue,
  REVIEW_DISPATCH_QUEUE_TOKEN,
  scheduleReviewInvitationJob,
} from '../../jobs/review-queue.constants';
import { MailService } from '../mail/mail.service';
import {
  CancelReservationDto,
  CreateReservationDto,
  RestaurantReservationsQueryDto,
} from './dto/reservation.dto';

const PACING_WINDOW_MINUTES = 30;
const DEFAULT_STAY_DURATION_MINUTES = 90;
const ACTIVE_STATUSES: ReservationStatus[] = [
  ReservationStatus.PENDING,
  ReservationStatus.CONFIRMED,
  ReservationStatus.ATTENDED,
];

type ReservationWithRelations = Prisma.ReservationGetPayload<{
  include: {
    restaurant: true;
    table: true;
    user: true;
    guest: true;
  };
}>;

interface ResolvedOwner {
  userId: string | null;
  guestId: string | null;
  customerName: string;
  customerEmail: string;
}

function timeToMinutes(time: string): number {
  const [hoursStr, minutesStr] = time.split(':');
  return parseInt(hoursStr, 10) * 60 + parseInt(minutesStr, 10);
}

function normalizeTimeString(time: string): string {
  return time.length === 5 ? `${time}:00` : time;
}

function addMinutesToTime(time: string, minutesToAdd: number): string {
  const totalMinutes = (timeToMinutes(time) + minutesToAdd) % (24 * 60);
  const hours = Math.floor(totalMinutes / 60).toString().padStart(2, '0');
  const minutes = (totalMinutes % 60).toString().padStart(2, '0');
  return `${hours}:${minutes}:00`;
}

function parseUtcDate(dateStr: string): Date {
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(dateStr)) {
    throw new BadRequestException('La fecha de reserva solicitada no es válida.');
  }
  return parsed;
}

function generateManageToken(): string {
  return `tok_${randomBytes(16).toString('hex')}`;
}

function buildManageUrl(manageToken: string): string {
  const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  return `${appUrl}/reservas/gestionar/${manageToken}`;
}

function extractGuestData(dto: CreateReservationDto) {
  const fullName = (dto.guest?.fullName ?? dto.guestName)?.trim();
  const email = (dto.guest?.email ?? dto.guestEmail)?.trim().toLowerCase();
  const phone = (dto.guest?.phone ?? dto.guestPhone)?.trim();

  if (!fullName || !email || !phone) {
    throw new BadRequestException(
      'Para reservar como invitado debes ingresar nombre completo, correo electrónico y teléfono.'
    );
  }
  return { fullName, email, phone };
}

function resolveReservationNotes(dto: CreateReservationDto): string | null {
  const text = (dto.notes ?? dto.specialRequests)?.trim();
  return text || null;
}

function mapReservationToDetail(record: ReservationWithRelations): IReservationDetail {
  const customerName = record.user?.fullName || record.guest?.fullName || 'Comensal';
  const customerEmail = record.user?.email || record.guest?.email || '';
  const customerPhone = record.user?.phone || record.guest?.phone || null;

  return {
    id: record.id,
    restaurantId: record.restaurantId,
    restaurantName: record.restaurant.name,
    restaurantSlug: record.restaurant.slug,
    tableId: record.tableId,
    tableIdentifier: record.table?.identifier || null,
    userId: record.userId,
    guestId: record.guestId,
    customerName,
    customerEmail,
    customerPhone,
    reservationDate: record.reservationDate.toISOString().slice(0, 10),
    startTime: record.startTime,
    partySize: record.partySize,
    status: record.status as ReservationStatusEnum,
    manageToken: record.manageToken,
    notes: record.notes,
    attendedAt: record.attendedAt ? record.attendedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
  };
}

@Injectable()
export class ReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    @Optional()
    @Inject(REVIEW_DISPATCH_QUEUE_TOKEN)
    private readonly reviewQueue?: IReviewDispatchQueue
  ) {}

  private async assertShiftIsOpen(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    dayOfWeek: number,
    startMin: number
  ): Promise<void> {
    const operatingHours = await tx.operatingHours.findMany({
      where: { restaurantId, dayOfWeek, isClosed: false },
    });

    const isInsideShift = operatingHours.some((shift) => {
      const openMin = timeToMinutes(shift.openTime);
      const closeMin = timeToMinutes(shift.closeTime);
      return startMin >= openMin && startMin + PACING_WINDOW_MINUTES <= closeMin;
    });

    if (!isInsideShift) {
      throw new BadRequestException(
        'El horario seleccionado se encuentra fuera de los turnos de atención del restaurante.'
      );
    }
  }

  private async assertSlotCapacity(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    targetDate: Date,
    startMin: number,
    partySize: number,
    maxPaxPerSlot: number
  ): Promise<void> {
    const activeReservations = await tx.reservation.findMany({
      where: {
        restaurantId,
        reservationDate: targetDate,
        status: { in: ACTIVE_STATUSES },
      },
      select: { startTime: true, partySize: true },
    });

    const windowStart = Math.floor(startMin / PACING_WINDOW_MINUTES) * PACING_WINDOW_MINUTES;
    const occupiedPax = activeReservations.reduce((acc, res) => {
      const resMin = timeToMinutes(res.startTime);
      return resMin >= windowStart && resMin < windowStart + PACING_WINDOW_MINUTES
        ? acc + res.partySize
        : acc;
    }, 0);

    if (occupiedPax + partySize > maxPaxPerSlot) {
      throw new ConflictException(
        'El cupo para este bloque horario se encuentra agotado. Elige otro horario.'
      );
    }
  }

  private async validateRestaurantCapacityAndShift(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    targetDate: Date,
    startTime: string,
    partySize: number
  ) {
    const restaurant = await tx.restaurant.findUnique({
      where: { id: restaurantId },
      include: { city: true },
    });

    if (!restaurant || !restaurant.isActive || !restaurant.city.isActive) {
      throw new NotFoundException('El restaurante seleccionado no está disponible.');
    }

    const startMin = timeToMinutes(startTime);
    await this.assertShiftIsOpen(tx, restaurantId, targetDate.getUTCDay(), startMin);
    await this.assertSlotCapacity(
      tx,
      restaurantId,
      targetDate,
      startMin,
      partySize,
      restaurant.maxPaxPerSlot
    );

    return restaurant;
  }

  private async resolveReservationOwner(
    tx: Prisma.TransactionClient,
    dto: CreateReservationDto,
    userId?: string
  ): Promise<ResolvedOwner> {
    if (userId) {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('El usuario autenticado no existe.');
      return {
        userId: user.id,
        guestId: null,
        customerName: user.fullName,
        customerEmail: user.email,
      };
    }

    const guestData = extractGuestData(dto);
    const existingGuest = await tx.guest.findFirst({
      where: { email: guestData.email },
      orderBy: { createdAt: 'desc' },
    });

    const guest = existingGuest
      ? await tx.guest.update({
          where: { id: existingGuest.id },
          data: { fullName: guestData.fullName, phone: guestData.phone },
        })
      : await tx.guest.create({ data: guestData });

    return {
      userId: null,
      guestId: guest.id,
      customerName: guest.fullName,
      customerEmail: guest.email,
    };
  }

  async createReservation(
    dto: CreateReservationDto,
    userId?: string
  ): Promise<ICreateReservationResponse> {
    const startTime = normalizeTimeString(dto.startTime);
    const targetDate = parseUtcDate(dto.reservationDate);

    const txResult = await this.prisma.$transaction(async (tx) => {
      const restaurant = await this.validateRestaurantCapacityAndShift(
        tx,
        dto.restaurantId,
        targetDate,
        startTime,
        dto.partySize
      );
      const owner = await this.resolveReservationOwner(tx, dto, userId);

      const created = await tx.reservation.create({
        data: {
          restaurantId: restaurant.id,
          userId: owner.userId,
          guestId: owner.guestId,
          reservationDate: targetDate,
          startTime,
          partySize: dto.partySize,
          status: ReservationStatus.CONFIRMED,
          manageToken: generateManageToken(),
          notes: resolveReservationNotes(dto),
        },
      });

      return { created, restaurantName: restaurant.name, owner };
    });

    const manageUrl = buildManageUrl(txResult.created.manageToken);
    await this.mailService.sendReservationConfirmation({
      to: txResult.owner.customerEmail,
      customerName: txResult.owner.customerName,
      restaurantName: txResult.restaurantName,
      reservationDate: dto.reservationDate,
      startTime,
      partySize: dto.partySize,
      manageUrl,
    });

    return {
      id: txResult.created.id,
      status: txResult.created.status as ReservationStatusEnum,
      manageToken: txResult.created.manageToken,
      manageUrl,
      reservationDate: dto.reservationDate,
      startTime: txResult.created.startTime,
      endTime: addMinutesToTime(txResult.created.startTime, DEFAULT_STAY_DURATION_MINUTES),
      partySize: txResult.created.partySize,
    };
  }

  async getReservationByManageToken(token: string): Promise<IManageReservationDetail> {
    const record = await this.prisma.reservation.findUnique({
      where: { manageToken: token },
      include: { restaurant: true, user: true, guest: true },
    });

    if (!record) {
      throw new NotFoundException('La reserva solicitada no existe.');
    }

    const canCancel =
      record.status === ReservationStatus.PENDING ||
      record.status === ReservationStatus.CONFIRMED;

    return {
      id: record.id,
      restaurant: {
        id: record.restaurant.id,
        name: record.restaurant.name,
        slug: record.restaurant.slug,
        address: record.restaurant.address,
      },
      customerName: record.user?.fullName || record.guest?.fullName || 'Invitado',
      partySize: record.partySize,
      reservationDate: record.reservationDate.toISOString().slice(0, 10),
      startTime: record.startTime,
      endTime: addMinutesToTime(record.startTime, DEFAULT_STAY_DURATION_MINUTES),
      status: record.status as ReservationStatusEnum,
      notes: record.notes,
      canCancel,
    };
  }

  async cancelReservationByToken(
    token: string,
    dto: CancelReservationDto
  ): Promise<ICancelReservationResponse> {
    const record = await this.prisma.reservation.findUnique({
      where: { manageToken: token },
    });

    if (!record) {
      throw new NotFoundException('La reserva solicitada no existe.');
    }

    if (
      record.status !== ReservationStatus.PENDING &&
      record.status !== ReservationStatus.CONFIRMED
    ) {
      throw new BadRequestException('Esta reserva ya no puede ser cancelada.');
    }

    const reason = dto.cancellationReason?.trim();
    const updatedNotes = reason
      ? [record.notes, `Cancelación: ${reason}`].filter(Boolean).join(' | ')
      : record.notes;

    const updated = await this.prisma.reservation.update({
      where: { id: record.id },
      data: {
        status: ReservationStatus.CANCELLED,
        notes: updatedNotes,
      },
    });

    return {
      id: updated.id,
      status: updated.status as ReservationStatusEnum,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async getCustomerReservations(userId: string): Promise<IReservationDetail[]> {
    const records = await this.prisma.reservation.findMany({
      where: {
        OR: [{ userId }, { guest: { userId } }],
      },
      include: { restaurant: true, table: true, user: true, guest: true },
      orderBy: [{ reservationDate: 'desc' }, { startTime: 'desc' }],
    });

    return records.map(mapReservationToDetail);
  }

  async getRestaurantReservations(
    restaurantId: string,
    query: RestaurantReservationsQueryDto
  ): Promise<IReservationDetail[]> {
    const where: Prisma.ReservationWhereInput = { restaurantId };
    if (query.date) where.reservationDate = parseUtcDate(query.date);
    if (query.status) where.status = query.status as ReservationStatus;

    const records = await this.prisma.reservation.findMany({
      where,
      include: { restaurant: true, table: true, user: true, guest: true },
      orderBy: [{ reservationDate: 'asc' }, { startTime: 'asc' }],
    });

    return records.map(mapReservationToDetail);
  }

  async updateReservationStatus(
    restaurantId: string,
    reservationId: string,
    status: ReservationStatusEnum
  ): Promise<IReservationDetail> {
    const record = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
    });

    if (!record || record.restaurantId !== restaurantId) {
      throw new NotFoundException('La reserva especificada no existe en este restaurante.');
    }

    const updated = await this.prisma.reservation.update({
      where: { id: reservationId },
      data: {
        status: status as ReservationStatus,
        ...(status === ReservationStatusEnum.ATTENDED ? { attendedAt: new Date() } : {}),
      },
      include: { restaurant: true, table: true, user: true, guest: true },
    });

    if (status === ReservationStatusEnum.ATTENDED) {
      await scheduleReviewInvitationJob(this.reviewQueue, {
        reservationId: updated.id,
        restaurantId: updated.restaurantId,
        guestEmail: updated.user?.email ?? updated.guest?.email ?? '',
        guestName: updated.user?.fullName ?? updated.guest?.fullName ?? 'Comensal',
      });
    }

    return mapReservationToDetail(updated);
  }

  async lookupGuestReservationsByEmail(email: string): Promise<IGuestReservationLookupResponse> {
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existingUser) {
      return {
        requiresLogin: true,
        message: 'Este correo ya tiene una cuenta registrada. Inicia sesión para ver tus reservas.',
        reservations: [],
      };
    }

    const records = await this.prisma.reservation.findMany({
      where: { userId: null, guest: { email: normalizedEmail } },
      include: { restaurant: true, table: true, user: true, guest: true },
      orderBy: [{ reservationDate: 'desc' }, { startTime: 'desc' }],
    });

    return {
      requiresLogin: false,
      reservations: records.map(mapReservationToDetail),
    };
  }
}
