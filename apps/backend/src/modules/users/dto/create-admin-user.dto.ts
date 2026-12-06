import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';

export class CreateAdminUserDto {
  @IsString({ message: 'El nombre completo debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre completo es obligatorio' })
  @MinLength(2, { message: 'El nombre completo debe tener al menos 2 caracteres' })
  @MaxLength(150, { message: 'El nombre completo no puede superar los 150 caracteres' })
  fullName: string;

  @IsEmail({}, { message: 'Debe proporcionar un correo electrónico válido' })
  @IsNotEmpty({ message: 'El correo electrónico es obligatorio' })
  email: string;

  @IsOptional()
  @IsString({ message: 'El teléfono debe ser una cadena de texto' })
  @MaxLength(30, { message: 'El teléfono no puede superar los 30 caracteres' })
  phone?: string;

  @IsIn(
    [
      StaffRoleEnum.RESTAURANT_ADMIN,
      StaffRoleEnum.HOSTESS,
      StaffRoleEnum.WAITER,
      StaffRoleEnum.CASHIER,
      SystemRoleEnum.CUSTOMER,
    ],
    {
      message: 'El rol destino debe ser RESTAURANT_ADMIN, HOSTESS, WAITER, CASHIER o CUSTOMER',
    }
  )
  @IsNotEmpty({ message: 'El rol destino es obligatorio' })
  targetRole: StaffRoleEnum | SystemRoleEnum;

  @IsOptional()
  @IsUUID('4', { message: 'El restaurantId debe ser un UUID válido' })
  restaurantId?: string;

  @IsString({ message: 'La contraseña temporal debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La contraseña temporal es obligatoria' })
  @MinLength(8, { message: 'La contraseña temporal debe tener al menos 8 caracteres' })
  @Matches(/^(?=.*[a-zA-Z])(?=.*[0-9]).*$/, {
    message: 'La contraseña temporal debe incluir al menos una letra y un número',
  })
  tempPassword: string;
}
