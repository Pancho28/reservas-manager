import { Type } from 'class-transformer';
import {
  IsEmail,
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
  ValidateNested,
} from 'class-validator';
import { ReservationStatusEnum } from '@reservas/shared';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export class ReservationGuestDto {
  @IsString({ message: 'El nombre del invitado debe ser texto' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(150)
  fullName!: string;

  @IsEmail({}, { message: 'Debe ser un correo electrónico válido' })
  email!: string;

  @IsString({ message: 'El teléfono debe ser texto' })
  @MinLength(6, { message: 'El teléfono debe tener al menos 6 caracteres' })
  @MaxLength(30)
  phone!: string;
}

export class CreateReservationDto {
  @IsUUID('4', { message: 'restaurantId debe ser un UUID válido' })
  restaurantId!: string;

  @IsString()
  @Matches(DATE_REGEX, { message: 'El formato de fecha debe ser YYYY-MM-DD' })
  reservationDate!: string;

  @IsString()
  @Matches(TIME_REGEX, { message: 'El formato de hora debe ser HH:mm o HH:mm:ss' })
  startTime!: string;

  @Type(() => Number)
  @IsInt({ message: 'La cantidad de comensales debe ser un entero' })
  @Min(1, { message: 'Debe haber al menos 1 comensal' })
  @Max(30, { message: 'Máximo 30 comensales por reserva online' })
  partySize!: number;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  guestName?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Debe ser un correo electrónico válido' })
  guestEmail?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(30)
  guestPhone?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ReservationGuestDto)
  guest?: ReservationGuestDto;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  specialRequests?: string;
}

export class CancelReservationDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  cancellationReason?: string;
}

export class UpdateReservationStatusDto {
  @IsEnum(ReservationStatusEnum, { message: 'Estado de reserva no válido' })
  status!: ReservationStatusEnum;
}

export class RestaurantReservationsQueryDto {
  @IsOptional()
  @IsString()
  @Matches(DATE_REGEX, { message: 'El formato de fecha debe ser YYYY-MM-DD' })
  date?: string;

  @IsOptional()
  @IsEnum(ReservationStatusEnum, { message: 'Estado de reserva no válido' })
  status?: ReservationStatusEnum;
}

export class LookupGuestReservationsDto {
  @IsEmail({}, { message: 'Debe ser un correo electrónico válido' })
  email!: string;
}
