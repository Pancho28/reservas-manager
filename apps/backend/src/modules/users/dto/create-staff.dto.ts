import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { StaffRoleEnum } from '@reservas/shared';

export class CreateStaffDto {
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

  @IsIn([StaffRoleEnum.HOSTESS, StaffRoleEnum.WAITER, StaffRoleEnum.CASHIER], {
    message: 'El rol de staff debe ser HOSTESS, WAITER o CASHIER',
  })
  @IsNotEmpty({ message: 'El rol de staff es obligatorio' })
  staffRole: StaffRoleEnum;

  @IsString({ message: 'La contraseña temporal debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La contraseña temporal es obligatoria' })
  @MinLength(8, { message: 'La contraseña temporal debe tener al menos 8 caracteres' })
  @Matches(/^(?=.*[a-zA-Z])(?=.*[0-9]).*$/, {
    message: 'La contraseña temporal debe incluir al menos una letra y un número',
  })
  tempPassword: string;
}
