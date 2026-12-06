import { StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';

const STAFF_ROLE_MAP: Record<string, string> = {
  [StaffRoleEnum.RESTAURANT_ADMIN]: 'Administrador de Restaurante',
  [StaffRoleEnum.HOSTESS]: 'Recepcionista',
  [StaffRoleEnum.WAITER]: 'Camarero',
  [StaffRoleEnum.CASHIER]: 'Cajero',
};

const FLOOR_STAFF_ROLES = new Set<string>([
  StaffRoleEnum.HOSTESS,
  StaffRoleEnum.WAITER,
  StaffRoleEnum.CASHIER,
]);

/**
 * Retorna la etiqueta legible en español para un rol de sistema o personal.
 */
export function getRoleLabel(
  systemRole?: string | SystemRoleEnum | null,
  staffRole?: string | StaffRoleEnum | null
): string {
  if (systemRole === SystemRoleEnum.SUPERADMIN) {
    return 'Super Administrador';
  }

  if (staffRole && STAFF_ROLE_MAP[staffRole]) {
    return STAFF_ROLE_MAP[staffRole];
  }

  return 'Comensal';
}

/**
 * Indica si el rol operativo corresponde a personal de atención en sala.
 */
export function isFloorStaffRole(staffRole?: string | StaffRoleEnum | null): boolean {
  return Boolean(staffRole && FLOOR_STAFF_ROLES.has(staffRole));
}

/**
 * Determina la ruta principal de aterrizaje tras autenticación según el rol real.
 */
export function getDefaultRouteForUser(
  systemRole?: string | SystemRoleEnum | null,
  staffRole?: string | StaffRoleEnum | null
): string {
  if (
    systemRole === SystemRoleEnum.SUPERADMIN ||
    staffRole === StaffRoleEnum.RESTAURANT_ADMIN
  ) {
    return '/admin/usuarios';
  }

  if (isFloorStaffRole(staffRole)) {
    return '/hostess/sala';
  }

  return '/';
}
