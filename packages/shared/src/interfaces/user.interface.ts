import { SystemRoleEnum, StaffRoleEnum } from '../enums/roles.enum.js';

export interface IStaffAssignment {
  id: string;
  restaurantId: string;
  restaurantName?: string;
  staffRole: StaffRoleEnum;
  isActive: boolean;
}

export interface IUserProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  systemRole: SystemRoleEnum;
  isActive?: boolean;
  staffAssignments: IStaffAssignment[];
  createdAt?: string | Date;
}

export interface IUserSyncPayload {
  email: string;
  fullName: string;
  phone?: string | null;
}

export interface IUserSyncResponse {
  id: string;
  email: string;
  claimedGuestsCount: number;
  syncedAt: string;
}

export interface IUserListItem {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  systemRole: SystemRoleEnum;
  staffRole?: StaffRoleEnum | null;
  restaurantId?: string | null;
  restaurantName?: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface IRegisterCustomerResponse {
  id: string;
  email: string;
  fullName: string;
  systemRole: SystemRoleEnum;
  claimedReservationsCount: number;
  createdAt: string;
}

export interface IStaffActionResponse {
  id: string;
  userId?: string;
  email?: string;
  fullName?: string;
  staffRole?: StaffRoleEnum;
  restaurantId?: string;
  isActive: boolean;
  message?: string;
}

