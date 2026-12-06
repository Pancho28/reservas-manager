import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateReviewDto {
  @IsUUID('4', { message: 'reservationId debe ser un UUID válido' })
  reservationId!: string;

  @IsString({ message: 'El token de gestión debe ser texto' })
  @MinLength(8, { message: 'El token de gestión es obligatorio' })
  @MaxLength(64)
  manageToken!: string;

  @Type(() => Number)
  @IsInt({ message: 'La calificación de comida debe ser entera' })
  @Min(1, { message: 'La calificación mínima de comida es 1' })
  @Max(5, { message: 'La calificación máxima de comida es 5' })
  ratingFood!: number;

  @Type(() => Number)
  @IsInt({ message: 'La calificación de ambiente debe ser entera' })
  @Min(1, { message: 'La calificación mínima de ambiente es 1' })
  @Max(5, { message: 'La calificación máxima de ambiente es 5' })
  ratingAmbiance!: number;

  @Type(() => Number)
  @IsInt({ message: 'La calificación de servicio debe ser entera' })
  @Min(1, { message: 'La calificación mínima de servicio es 1' })
  @Max(5, { message: 'La calificación máxima de servicio es 5' })
  ratingService!: number;

  @IsOptional()
  @IsString({ message: 'El comentario debe ser texto' })
  @MaxLength(1000, { message: 'El comentario no puede superar los 1000 caracteres' })
  comment?: string;
}
