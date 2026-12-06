import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma, ReservationStatus, TableStatus } from '@prisma/client';
import {
  ICheckInReservationResponse,
  IFloorPlanLayoutResponse,
  IFloorPlanTable,
  IFloorPlanZone,
  IRestaurantZone,
  ITable,
  ITableCurrentReservation,
  ReservationStatusEnum,
  TableStatusEnum,
} from '@reservas/shared';
import {
  IReviewDispatchQueue,
  REVIEW_DISPATCH_QUEUE_TOKEN,
  scheduleReviewInvitationJob,
} from '../../jobs/review-queue.constants';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CheckInReservationDto,
  CreateTableDto,
  CreateZoneDto,
  FloorLayoutQueryDto,
  UpdateTableDto,
  UpdateTableStatusDto,
  UpdateZoneDto,
} from './dto/floor-management.dto';

type PrismaDbClient = PrismaService | Prisma.TransactionClient;

interface LayoutReservationRow {
  id: string;
  partySize: number;
  startTime: string;
  status: ReservationStatus;
  user: { fullName: string } | null;
  guest: { fullName: string } | null;
}

interface LayoutTableRow {
  id: string;
  restaurantId: string;
  zoneId: string;
  identifier: string;
  capacity: number;
  gridX: number;
  gridY: number;
  status: TableStatus;
  isActive: boolean;
  reservations: LayoutReservationRow[];
}

function resolveLayoutDate(dateStr?: string): { targetDate: Date; dateIso: string } {
  const dateIso = dateStr ?? new Date().toISOString().slice(0, 10);
  const parsed = new Date(`${dateIso}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(dateIso)) {
    throw new BadRequestException('La fecha solicitada no es válida.');
  }
  return { targetDate: parsed, dateIso };
}

function buildCurrentReservation(table: LayoutTableRow): ITableCurrentReservation | null {
  const isOccupiedOrReserved =
    table.status === TableStatus.OCCUPIED || table.status === TableStatus.RESERVED;
  if (!isOccupiedOrReserved) {
    return null;
  }

  const activeRes = table.reservations[0];
  if (!activeRes) {
    return null;
  }

  return {
    id: activeRes.id,
    partySize: activeRes.partySize,
    customerName: activeRes.user?.fullName || activeRes.guest?.fullName || 'Cliente',
    startTime: activeRes.startTime,
    status: activeRes.status as ReservationStatusEnum,
  };
}

function mapTableRowToFloorPlan(table: LayoutTableRow, zoneName: string): IFloorPlanTable {
  return {
    id: table.id,
    restaurantId: table.restaurantId,
    zoneId: table.zoneId,
    zoneName,
    identifier: table.identifier,
    capacity: table.capacity,
    gridX: table.gridX,
    gridY: table.gridY,
    status: table.status as TableStatusEnum,
    isActive: table.isActive,
    currentReservation: buildCurrentReservation(table),
  };
}

function mapTableRecordToDto(
  table: {
    id: string;
    restaurantId: string;
    zoneId: string;
    identifier: string;
    capacity: number;
    gridX: number;
    gridY: number;
    status: TableStatus;
    isActive: boolean;
    zone?: { name: string } | null;
  }
): ITable {
  return {
    id: table.id,
    restaurantId: table.restaurantId,
    zoneId: table.zoneId,
    zoneName: table.zone?.name,
    identifier: table.identifier,
    capacity: table.capacity,
    gridX: table.gridX,
    gridY: table.gridY,
    status: table.status as TableStatusEnum,
    isActive: table.isActive,
  };
}

async function assertZoneOwnership(db: PrismaDbClient, restaurantId: string, zoneId: string) {
  const zone = await db.restaurantZone.findFirst({
    where: { id: zoneId, restaurantId },
    include: { _count: { select: { tables: true } } },
  });
  if (!zone) {
    throw new NotFoundException('La zona solicitada no existe en este restaurante.');
  }
  return zone;
}

async function assertTableOwnership(db: PrismaDbClient, restaurantId: string, tableId: string) {
  const table = await db.table.findFirst({
    where: { id: tableId, restaurantId },
  });
  if (!table) {
    throw new NotFoundException('La mesa solicitada no existe en este restaurante.');
  }
  return table;
}

@Injectable()
export class FloorManagementService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(REVIEW_DISPATCH_QUEUE_TOKEN)
    private readonly reviewQueue?: IReviewDispatchQueue
  ) {}

  async getFloorLayout(
    restaurantId: string,
    query: FloorLayoutQueryDto = {}
  ): Promise<IFloorPlanLayoutResponse> {
    const { targetDate, dateIso } = resolveLayoutDate(query.date);
    const zoneRows = await this.prisma.restaurantZone.findMany({
      where: { restaurantId },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        tables: {
          ...(query.includeInactive ? {} : { where: { isActive: true } }),
          orderBy: { identifier: 'asc' },
          include: {
            reservations: {
              where: {
                reservationDate: targetDate,
                status: { in: [ReservationStatus.CONFIRMED, ReservationStatus.ATTENDED] },
              },
              orderBy: { startTime: 'asc' },
              take: 1,
              include: {
                user: { select: { fullName: true } },
                guest: { select: { fullName: true } },
              },
            },
          },
        },
      },
    });

    const zones: IFloorPlanZone[] = zoneRows.map((zone) => ({
      id: zone.id,
      restaurantId: zone.restaurantId,
      name: zone.name,
      displayOrder: zone.displayOrder,
      tables: zone.tables.map((table) => mapTableRowToFloorPlan(table, zone.name)),
    }));

    return { restaurantId, date: dateIso, zones };
  }

  async createZone(restaurantId: string, dto: CreateZoneDto): Promise<IRestaurantZone> {
    const created = await this.prisma.restaurantZone.create({
      data: {
        restaurantId,
        name: dto.name.trim(),
        displayOrder: dto.displayOrder ?? 0,
      },
    });
    return {
      id: created.id,
      restaurantId: created.restaurantId,
      name: created.name,
      displayOrder: created.displayOrder,
      tablesCount: 0,
    };
  }

  async updateZone(
    restaurantId: string,
    zoneId: string,
    dto: UpdateZoneDto
  ): Promise<IRestaurantZone> {
    await assertZoneOwnership(this.prisma, restaurantId, zoneId);
    const updated = await this.prisma.restaurantZone.update({
      where: { id: zoneId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
      },
      include: { _count: { select: { tables: true } } },
    });
    return {
      id: updated.id,
      restaurantId: updated.restaurantId,
      name: updated.name,
      displayOrder: updated.displayOrder,
      tablesCount: updated._count.tables,
    };
  }

  async deleteZone(restaurantId: string, zoneId: string): Promise<{ deleted: true }> {
    const zone = await assertZoneOwnership(this.prisma, restaurantId, zoneId);
    if (zone._count.tables > 0) {
      throw new ConflictException('No puedes eliminar una zona que todavía tiene mesas asignadas.');
    }
    await this.prisma.restaurantZone.delete({ where: { id: zoneId } });
    return { deleted: true };
  }

  private async ensureUniqueIdentifier(
    restaurantId: string,
    identifier: string,
    excludeTableId?: string
  ): Promise<void> {
    const duplicate = await this.prisma.table.findFirst({
      where: {
        restaurantId,
        identifier,
        ...(excludeTableId ? { id: { not: excludeTableId } } : {}),
      },
    });
    if (duplicate) {
      throw new ConflictException('Ya existe una mesa con ese identificador en este restaurante.');
    }
  }

  async createTable(restaurantId: string, dto: CreateTableDto): Promise<ITable> {
    const normalizedIdentifier = dto.identifier.trim();
    await assertZoneOwnership(this.prisma, restaurantId, dto.zoneId);
    await this.ensureUniqueIdentifier(restaurantId, normalizedIdentifier);

    const created = await this.prisma.table.create({
      data: {
        restaurantId,
        zoneId: dto.zoneId,
        identifier: normalizedIdentifier,
        capacity: dto.capacity,
        gridX: dto.gridX,
        gridY: dto.gridY,
        status: TableStatus.AVAILABLE,
        isActive: true,
      },
      include: { zone: { select: { name: true } } },
    });
    return mapTableRecordToDto(created);
  }

  async updateTable(restaurantId: string, tableId: string, dto: UpdateTableDto): Promise<ITable> {
    await assertTableOwnership(this.prisma, restaurantId, tableId);
    if (dto.zoneId) {
      await assertZoneOwnership(this.prisma, restaurantId, dto.zoneId);
    }
    const normalizedIdentifier = dto.identifier?.trim();
    if (normalizedIdentifier) {
      await this.ensureUniqueIdentifier(restaurantId, normalizedIdentifier, tableId);
    }

    const updated = await this.prisma.table.update({
      where: { id: tableId },
      data: {
        ...(dto.zoneId !== undefined ? { zoneId: dto.zoneId } : {}),
        ...(normalizedIdentifier !== undefined ? { identifier: normalizedIdentifier } : {}),
        ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
        ...(dto.gridX !== undefined ? { gridX: dto.gridX } : {}),
        ...(dto.gridY !== undefined ? { gridY: dto.gridY } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { zone: { select: { name: true } } },
    });
    return mapTableRecordToDto(updated);
  }

  async updateTableStatus(
    restaurantId: string,
    tableId: string,
    dto: UpdateTableStatusDto
  ): Promise<{ id: string; status: TableStatusEnum }> {
    await assertTableOwnership(this.prisma, restaurantId, tableId);
    const updated = await this.prisma.table.update({
      where: { id: tableId },
      data: { status: dto.status as TableStatus },
    });
    return { id: updated.id, status: updated.status as TableStatusEnum };
  }

  private async markTableOccupiedIfPresent(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    tableId: string | null
  ): Promise<void> {
    if (!tableId) return;
    const table = await tx.table.findFirst({
      where: { id: tableId, restaurantId, isActive: true },
    });
    if (!table) {
      throw new NotFoundException('La mesa asignada no está activa o no pertenece al local.');
    }
    await tx.table.update({
      where: { id: tableId },
      data: { status: TableStatus.OCCUPIED },
    });
  }

  async checkInReservation(
    restaurantId: string,
    reservationId: string,
    dto: CheckInReservationDto
  ): Promise<ICheckInReservationResponse> {
    const result = await this.prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findFirst({ where: { id: reservationId, restaurantId } });
      if (!reservation) {
        throw new NotFoundException('La reserva solicitada no existe en este restaurante.');
      }
      if (reservation.status === ReservationStatus.CANCELLED || reservation.status === ReservationStatus.NO_SHOW) {
        throw new BadRequestException('No es posible hacer check-in de una reserva cancelada o marcada como no-show.');
      }
      const targetTableId = dto.tableId ?? reservation.tableId ?? null;
      await this.markTableOccupiedIfPresent(tx, restaurantId, targetTableId);

      const updated = await tx.reservation.update({
        where: { id: reservationId },
        data: { status: ReservationStatus.ATTENDED, attendedAt: new Date(), tableId: targetTableId },
        include: { user: { select: { email: true, fullName: true } }, guest: { select: { email: true, fullName: true } } },
      });
      return updated;
    });

    const reviewJobScheduled = await scheduleReviewInvitationJob(this.reviewQueue, {
      reservationId: result.id,
      restaurantId,
      guestEmail: result.user?.email || result.guest?.email || '',
      guestName: result.user?.fullName || result.guest?.fullName || 'Cliente',
    });

    return {
      reservationId: result.id,
      status: result.status as ReservationStatusEnum,
      tableId: result.tableId,
      attendedAt: (result.attendedAt ?? new Date()).toISOString(),
      reviewJobScheduled,
    };
  }
}
