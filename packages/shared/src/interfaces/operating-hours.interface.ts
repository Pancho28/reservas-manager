export interface IOperatingHours {
  id: string;
  restaurantId: string;
  dayOfWeek: number; // 0 = Domingo, ..., 6 = Sábado
  shiftName: string;
  openTime: string; // HH:mm:ss
  closeTime: string; // HH:mm:ss
  slotDurationMinutes: number;
  isClosed: boolean;
}

export interface IAvailabilitySlot {
  time: string; // "12:00:00"
  available: boolean;
  remainingPax: number;
}

export interface IAvailabilityShift {
  shiftName: string;
  slots: IAvailabilitySlot[];
}

export interface IRestaurantAvailabilityResponse {
  restaurantId: string;
  date: string; // "YYYY-MM-DD"
  partySize: number;
  maxPaxPerSlot: number;
  shifts: IAvailabilityShift[];
}

export interface IOperatingHoursConfigResponse {
  restaurantId: string;
  maxPaxPerSlot: number;
  operatingHours: IOperatingHours[];
}

export interface IAvailabilityQuery {
  date: string; // "YYYY-MM-DD"
  partySize: number;
}
