import { ReservationStatusEnum } from '../enums/reservation-status.enum.js';
import { TableStatusEnum } from '../enums/table-status.enum.js';

export interface ITable {
  id: string;
  restaurantId: string;
  zoneId: string;
  zoneName?: string;
  identifier: string;
  capacity: number;
  gridX: number;
  gridY: number;
  status: TableStatusEnum;
  isActive: boolean;
}

export interface IUpdateTableStatusPayload {
  status: TableStatusEnum;
}

export interface ITableCurrentReservation {
  id: string;
  partySize: number;
  customerName: string;
  startTime: string;
  status: ReservationStatusEnum;
}

export interface IFloorPlanTable extends ITable {
  currentReservation: ITableCurrentReservation | null;
}

export interface IFloorPlanZone {
  id: string;
  restaurantId: string;
  name: string;
  displayOrder: number;
  tables: IFloorPlanTable[];
}

export interface IFloorPlanLayoutResponse {
  restaurantId: string;
  date: string;
  zones: IFloorPlanZone[];
}

export interface ICheckInReservationPayload {
  tableId?: string;
}

export interface ICheckInReservationResponse {
  reservationId: string;
  status: ReservationStatusEnum;
  tableId: string | null;
  attendedAt: string;
  reviewJobScheduled: boolean;
}
