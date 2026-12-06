import { ReservationStatusEnum } from '../enums/reservation-status.enum.js';

export interface IReservationGuestInput {
  fullName: string;
  email: string;
  phone: string;
}

export interface ICreateReservationPayload {
  restaurantId: string;
  reservationDate: string; // "YYYY-MM-DD"
  startTime: string; // "HH:mm" o "HH:mm:ss"
  partySize: number;
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
  guest?: IReservationGuestInput;
  notes?: string;
  specialRequests?: string;
}

export interface ICreateReservationResponse {
  id: string;
  status: ReservationStatusEnum;
  manageToken: string;
  manageUrl: string;
  reservationDate: string;
  startTime: string;
  endTime: string;
  partySize: number;
}

export interface IManageReservationDetail {
  id: string;
  restaurant: {
    id: string;
    name: string;
    slug: string;
    address: string;
  };
  customerName: string;
  partySize: number;
  reservationDate: string;
  startTime: string;
  endTime: string;
  status: ReservationStatusEnum;
  notes?: string | null;
  canCancel: boolean;
}

export interface IReservationDetail {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantSlug?: string;
  tableId?: string | null;
  tableIdentifier?: string | null;
  userId?: string | null;
  guestId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  reservationDate: string;
  startTime: string;
  partySize: number;
  status: ReservationStatusEnum;
  manageToken: string;
  notes?: string | null;
  attendedAt?: string | null;
  createdAt: string;
}

export interface ICancelReservationResponse {
  id: string;
  status: ReservationStatusEnum;
  updatedAt: string;
}

export interface IGuestReservationLookupResponse {
  requiresLogin: boolean;
  message?: string;
  reservations: IReservationDetail[];
}
