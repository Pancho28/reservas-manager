import {
  registerCustomerSchema,
  createStaffSchema,
  createAdminUserSchema,
  StaffRoleEnum,
  SystemRoleEnum,
} from '../index.js';

describe('Auth & Users Validation Schemas (Zod)', () => {
  describe('registerCustomerSchema', () => {
    it('debe aceptar un registro de comensal válido', () => {
      const input = {
        fullName: 'Carlos Mendoza',
        email: 'carlos@example.com',
        phone: '+584121234567',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      };

      const result = registerCustomerSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('debe fallar si las contraseñas no coinciden', () => {
      const input = {
        fullName: 'Carlos Mendoza',
        email: 'carlos@example.com',
        phone: '+584121234567',
        password: 'Password123!',
        confirmPassword: 'DifferentPassword123!',
      };

      const result = registerCustomerSchema.safeParse(input);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0]?.message).toBe('Las contraseñas no coinciden');
      }
    });

    it('debe rechazar una contraseña con menos de 8 caracteres', () => {
      const input = {
        fullName: 'Carlos Mendoza',
        email: 'carlos@example.com',
        phone: '+584121234567',
        password: 'Pass1',
        confirmPassword: 'Pass1',
      };

      const result = registerCustomerSchema.safeParse(input);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0]?.message).toContain('al menos 8 caracteres');
      }
    });

    it('debe rechazar una contraseña que no contenga números', () => {
      const input = {
        fullName: 'Carlos Mendoza',
        email: 'carlos@example.com',
        phone: '+584121234567',
        password: 'PasswordSoloLetras',
        confirmPassword: 'PasswordSoloLetras',
      };

      const result = registerCustomerSchema.safeParse(input);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0]?.message).toContain('al menos un número');
      }
    });

    it('debe rechazar una contraseña que no contenga letras', () => {
      const input = {
        fullName: 'Carlos Mendoza',
        email: 'carlos@example.com',
        phone: '+584121234567',
        password: '12345678',
        confirmPassword: '12345678',
      };

      const result = registerCustomerSchema.safeParse(input);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0]?.message).toContain('al menos una letra');
      }
    });
  });

  describe('createStaffSchema', () => {
    it('debe permitir roles operativos válidos (HOSTESS, WAITER, CASHIER)', () => {
      const input = {
        fullName: 'Sofía Martínez',
        email: 'sofia@trattoria.com',
        staffRole: StaffRoleEnum.HOSTESS,
        tempPassword: 'TempPassword2026!',
      };

      const result = createStaffSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('debe rechazar si se intenta asignar RESTAURANT_ADMIN como rol de staff subordinado', () => {
      const input = {
        fullName: 'Sofía Martínez',
        email: 'sofia@trattoria.com',
        staffRole: 'RESTAURANT_ADMIN',
        tempPassword: 'TempPassword2026!',
      };

      const result = createStaffSchema.safeParse(input);
      expect(result.success).toBe(false);
    });
  });

  describe('createAdminUserSchema', () => {
    it('debe exigir restaurantId si el rol a asignar es RESTAURANT_ADMIN o staff', () => {
      const inputSinRestaurante = {
        fullName: 'Gerardo Blanco',
        email: 'gerardo@trattoria.com',
        targetRole: StaffRoleEnum.RESTAURANT_ADMIN,
        tempPassword: 'AdminPassword2026!',
      };

      const result = createAdminUserSchema.safeParse(inputSinRestaurante);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0]?.message).toContain('El restaurante es obligatorio');
      }
    });

    it('debe permitir crear CUSTOMER sin especificar restaurantId', () => {
      const inputCustomer = {
        fullName: 'Ana Comensal',
        email: 'ana@example.com',
        targetRole: SystemRoleEnum.CUSTOMER,
        tempPassword: 'CustomerPassword2026!',
      };

      const result = createAdminUserSchema.safeParse(inputCustomer);
      expect(result.success).toBe(true);
    });
  });
});
