import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export class AvailabilityQueryDto {
  @IsString({ message: 'La fecha debe ser una cadena de texto' })
  @Matches(DATE_REGEX, { message: 'El formato de fecha debe ser YYYY-MM-DD' })
  date!: string;

  @Type(() => Number)
  @IsInt({ message: 'La cantidad de comensales debe ser un número entero' })
  @Min(1, { message: 'El grupo mínimo es de 1 persona' })
  @Max(30, { message: 'El grupo máximo online es de 30 personas' })
  partySize!: number;
}

export class OperatingHourItemDto {
  @Type(() => Number)
  @IsInt({ message: 'El día de la semana debe ser un entero entre 0 y 6' })
  @Min(0, { message: 'El día mínimo es 0 (Domingo)' })
  @Max(6, { message: 'El día máximo es 6 (Sábado)' })
  dayOfWeek!: number;

  @IsString({ message: 'El nombre del turno debe ser texto' })
  @MinLength(2, { message: 'El nombre del turno debe tener al menos 2 caracteres' })
  @MaxLength(50, { message: 'El nombre del turno no puede superar 50 caracteres' })
  shiftName!: string;

  @IsString({ message: 'La hora de apertura debe ser texto' })
  @Matches(TIME_REGEX, { message: 'La hora de apertura debe tener formato HH:mm o HH:mm:ss' })
  openTime!: string;

  @IsString({ message: 'La hora de cierre debe ser texto' })
  @Matches(TIME_REGEX, { message: 'La hora de cierre debe tener formato HH:mm o HH:mm:ss' })
  closeTime!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La duración del bloque debe ser un número entero' })
  @IsIn([30, 60, 90], { message: 'La duración del bloque debe ser 30, 60 o 90 minutos' })
  slotDurationMinutes?: number;

  @IsOptional()
  @IsBoolean({ message: 'isClosed debe ser booleano' })
  isClosed?: boolean;
}

export class UpsertOperatingHoursDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'maxPaxPerSlot debe ser un número entero' })
  @Min(1, { message: 'El aforo mínimo por turno es 1' })
  @Max(500, { message: 'El aforo máximo por turno es 500' })
  maxPaxPerSlot?: number;

  @IsArray({ message: 'shifts debe ser un arreglo de turnos operativos' })
  @ValidateNested({ each: true })
  @Type(() => OperatingHourItemDto)
  shifts!: OperatingHourItemDto[];
}
