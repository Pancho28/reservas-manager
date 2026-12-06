import { IsOptional, IsString, IsUUID } from 'class-validator';

export class GetUsersQueryDto {
  @IsOptional()
  @IsUUID('4', { message: 'El restaurantId debe ser un UUID válido' })
  restaurantId?: string;

  @IsOptional()
  @IsString({ message: 'El rol debe ser una cadena de texto' })
  role?: string;

  @IsOptional()
  @IsString({ message: 'El término de búsqueda debe ser una cadena de texto' })
  search?: string;
}
