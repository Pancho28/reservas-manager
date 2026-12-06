import { getRoleLabel, getDefaultRouteForUser, isFloorStaffRole } from './role-utils';
import { StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';

describe('role-utils', () => {
  describe('getRoleLabel', () => {
    it('debe retornar "Super Administrador" cuando el rol es SUPERADMIN', () => {
      expect(getRoleLabel(SystemRoleEnum.SUPERADMIN)).toBe('Super Administrador');
    });

    it('debe priorizar el staffRole cuando está presente', () => {
      expect(getRoleLabel(SystemRoleEnum.STAFF, StaffRoleEnum.RESTAURANT_ADMIN)).toBe(
        'Administrador de Restaurante'
      );
      expect(getRoleLabel(SystemRoleEnum.STAFF, StaffRoleEnum.HOSTESS)).toBe('Recepcionista');
      expect(getRoleLabel(SystemRoleEnum.STAFF, StaffRoleEnum.WAITER)).toBe('Camarero');
      expect(getRoleLabel(SystemRoleEnum.STAFF, StaffRoleEnum.CASHIER)).toBe('Cajero');
    });

    it('debe retornar "Comensal" para rol CUSTOMER o sin rol definido', () => {
      expect(getRoleLabel(SystemRoleEnum.CUSTOMER)).toBe('Comensal');
      expect(getRoleLabel(undefined, undefined)).toBe('Comensal');
    });
  });

  describe('isFloorStaffRole', () => {
    it('debe identificar HOSTESS, WAITER y CASHIER como roles operativos de sala', () => {
      expect(isFloorStaffRole(StaffRoleEnum.HOSTESS)).toBe(true);
      expect(isFloorStaffRole(StaffRoleEnum.WAITER)).toBe(true);
      expect(isFloorStaffRole(StaffRoleEnum.CASHIER)).toBe(true);
      expect(isFloorStaffRole(StaffRoleEnum.RESTAURANT_ADMIN)).toBe(false);
      expect(isFloorStaffRole(undefined)).toBe(false);
    });
  });

  describe('getDefaultRouteForUser', () => {
    it('debe dirigir SUPERADMIN y RESTAURANT_ADMIN a /admin/usuarios', () => {
      expect(getDefaultRouteForUser(SystemRoleEnum.SUPERADMIN)).toBe('/admin/usuarios');
      expect(getDefaultRouteForUser(SystemRoleEnum.STAFF, StaffRoleEnum.RESTAURANT_ADMIN)).toBe(
        '/admin/usuarios'
      );
    });

    it('debe dirigir HOSTESS, WAITER y CASHIER a /hostess/sala', () => {
      expect(getDefaultRouteForUser(SystemRoleEnum.STAFF, StaffRoleEnum.HOSTESS)).toBe(
        '/hostess/sala'
      );
      expect(getDefaultRouteForUser(SystemRoleEnum.STAFF, StaffRoleEnum.WAITER)).toBe(
        '/hostess/sala'
      );
      expect(getDefaultRouteForUser(SystemRoleEnum.STAFF, StaffRoleEnum.CASHIER)).toBe(
        '/hostess/sala'
      );
    });

    it('debe dirigir CUSTOMER a /', () => {
      expect(getDefaultRouteForUser(SystemRoleEnum.CUSTOMER)).toBe('/');
    });
  });
});
