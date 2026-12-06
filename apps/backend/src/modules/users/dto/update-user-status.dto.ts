import { IsBoolean, IsNotEmpty } from 'class-validator';

export class UpdateUserStatusDto {
  @IsBoolean({ message: 'El campo isActive debe ser un valor booleano' })
  @IsNotEmpty({ message: 'El campo isActive es obligatorio' })
  isActive: boolean;
}
