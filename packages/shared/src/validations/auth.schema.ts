import { z } from 'zod';
import { StaffRoleEnum, SystemRoleEnum } from '../enums/roles.enum.js';

export const loginSchema = z.object({
  email: z.string().email('Debe ser un correo electrónico válido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const passwordPolicySchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .regex(/[a-zA-Z]/, 'La contraseña debe incluir al menos una letra')
  .regex(/[0-9]/, 'La contraseña debe incluir al menos un número');

export const baseUserFields = {
  fullName: z.string().min(2, 'El nombre completo debe tener al menos 2 caracteres').max(150),
  email: z.string().email('Debe ser un correo electrónico válido'),
  phone: z.string().max(30).optional().nullable(),
};

export const registerCustomerSchema = z
  .object({
    ...baseUserFields,
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, 'Confirma tu contraseña'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  });

export type RegisterCustomerInput = z.infer<typeof registerCustomerSchema>;

export const registerCustomerPayloadSchema = z.object({
  ...baseUserFields,
  password: passwordPolicySchema,
});

export type RegisterCustomerPayload = z.infer<typeof registerCustomerPayloadSchema>;

export const createStaffSchema = z.object({
  ...baseUserFields,
  staffRole: z.enum([StaffRoleEnum.HOSTESS, StaffRoleEnum.WAITER, StaffRoleEnum.CASHIER], {
    errorMap: () => ({ message: 'El rol de staff debe ser HOSTESS, WAITER o CASHIER' }),
  }),
  tempPassword: passwordPolicySchema,
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export const createAdminUserSchema = z
  .object({
    ...baseUserFields,
    targetRole: z.enum([
      StaffRoleEnum.RESTAURANT_ADMIN,
      StaffRoleEnum.HOSTESS,
      StaffRoleEnum.WAITER,
      StaffRoleEnum.CASHIER,
      SystemRoleEnum.CUSTOMER,
    ]),
    restaurantId: z.string().uuid('Debe ser un UUID válido de restaurante').optional().nullable(),
    tempPassword: passwordPolicySchema,
  })
  .refine(
    (data) => {
      if (data.targetRole !== SystemRoleEnum.CUSTOMER && !data.restaurantId) {
        return false;
      }
      return true;
    },
    {
      message: 'El restaurante es obligatorio para roles de personal (Staff/Admin)',
      path: ['restaurantId'],
    }
  );

export type CreateAdminUserInput = z.infer<typeof createAdminUserSchema>;

export const updateStaffStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'El estado isActive es requerido' }),
});

export type UpdateStaffStatusInput = z.infer<typeof updateStaffStatusSchema>;

export const userSyncSchema = z.object({
  ...baseUserFields,
});

export type UserSyncInput = z.infer<typeof userSyncSchema>;

