import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { TableStatusEnum } from '@reservas/shared';

export class CreateZoneDto {
  @IsString({ message: 'El nombre de la zona debe ser texto' })
  @MinLength(2, { message: 'El nombre de la zona debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El nombre de la zona no puede superar los 100 caracteres' })
  name!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El orden de visualización debe ser un número entero' })
  @Min(0)
  @Max(100)
  displayOrder?: number;
}

export class UpdateZoneDto {
  @IsOptional()
  @IsString({ message: 'El nombre de la zona debe ser texto' })
  @MinLength(2, { message: 'El nombre de la zona debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El nombre de la zona no puede superar los 100 caracteres' })
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El orden de visualización debe ser un número entero' })
  @Min(0)
  @Max(100)
  displayOrder?: number;
}

export class CreateTableDto {
  @IsUUID('4', { message: 'zoneId debe ser un UUID válido' })
  zoneId!: string;

  @IsString({ message: 'El identificador de la mesa debe ser texto' })
  @MinLength(1, { message: 'El identificador de mesa es obligatorio' })
  @MaxLength(50)
  identifier!: string;

  @Type(() => Number)
  @IsInt({ message: 'La capacidad debe ser un número entero' })
  @Min(1, { message: 'La capacidad mínima es 1 comensal' })
  @Max(30, { message: 'La capacidad máxima por mesa es 30 comensales' })
  capacity!: number;

  @Type(() => Number)
  @IsInt({ message: 'La coordenada X debe ser un número entero' })
  @Min(0)
  @Max(1000)
  gridX!: number;

  @Type(() => Number)
  @IsInt({ message: 'La coordenada Y debe ser un número entero' })
  @Min(0)
  @Max(1000)
  gridY!: number;
}

export class UpdateTableDto {
  @IsOptional()
  @IsUUID('4', { message: 'zoneId debe ser un UUID válido' })
  zoneId?: string;

  @IsOptional()
  @IsString({ message: 'El identificador de la mesa debe ser texto' })
  @MinLength(1, { message: 'El identificador de mesa es obligatorio' })
  @MaxLength(50)
  identifier?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La capacidad debe ser un número entero' })
  @Min(1, { message: 'La capacidad mínima es 1 comensal' })
  @Max(30, { message: 'La capacidad máxima por mesa es 30 comensales' })
  capacity?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La coordenada X debe ser un número entero' })
  @Min(0)
  @Max(1000)
  gridX?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La coordenada Y debe ser un número entero' })
  @Min(0)
  @Max(1000)
  gridY?: number;

  @IsOptional()
  @IsBoolean({ message: 'isActive debe ser booleano' })
  isActive?: boolean;
}

export class UpdateTableStatusDto {
  @IsEnum(TableStatusEnum, { message: 'Estado de mesa no válido' })
  status!: TableStatusEnum;
}

export class CheckInReservationDto {
  @IsOptional()
  @IsUUID('4', { message: 'tableId debe ser un UUID válido' })
  tableId?: string;
}

export class FloorLayoutQueryDto {
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'El formato de fecha debe ser YYYY-MM-DD' })
  date?: string;

  @IsOptional()
  @IsUUID('4', { message: 'restaurantId debe ser un UUID válido' })
  restaurantId?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeInactive?: boolean;
}
