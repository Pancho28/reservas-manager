import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateRestaurantDto {
  @IsUUID('4', { message: 'Debe proporcionar un ID de ciudad válido' })
  cityId: string;

  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres' })
  name: string;

  @IsOptional()
  @IsString({ message: 'El slug debe ser una cadena de texto' })
  @MinLength(2, { message: 'El slug debe tener al menos 2 caracteres' })
  @MaxLength(180, { message: 'El slug no puede superar 180 caracteres' })
  slug?: string;

  @IsOptional()
  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  @MaxLength(1000, { message: 'La descripción no puede superar 1000 caracteres' })
  description?: string;

  @IsString({ message: 'La dirección debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La dirección es obligatoria' })
  @MinLength(3, { message: 'La dirección debe tener al menos 3 caracteres' })
  @MaxLength(255, { message: 'La dirección no puede superar 255 caracteres' })
  address: string;

  @IsOptional()
  @IsString({ message: 'El bannerUrl debe ser una cadena de texto' })
  bannerUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'maxPaxPerSlot debe ser un número entero' })
  @Min(1, { message: 'La capacidad por turno debe ser al menos 1' })
  @Max(500, { message: 'La capacidad por turno no puede superar 500' })
  maxPaxPerSlot?: number;
}

export class UpdateRestaurantDto {
  @IsOptional()
  @IsUUID('4', { message: 'Debe proporcionar un ID de ciudad válido' })
  cityId?: string;

  @IsOptional()
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'El slug debe ser una cadena de texto' })
  @MinLength(2, { message: 'El slug debe tener al menos 2 caracteres' })
  @MaxLength(180, { message: 'El slug no puede superar 180 caracteres' })
  slug?: string;

  @IsOptional()
  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  @MaxLength(1000, { message: 'La descripción no puede superar 1000 caracteres' })
  description?: string;

  @IsOptional()
  @IsString({ message: 'La dirección debe ser una cadena de texto' })
  @MinLength(3, { message: 'La dirección debe tener al menos 3 caracteres' })
  @MaxLength(255, { message: 'La dirección no puede superar 255 caracteres' })
  address?: string;

  @IsOptional()
  @IsString({ message: 'El bannerUrl debe ser una cadena de texto' })
  bannerUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'maxPaxPerSlot debe ser un número entero' })
  @Min(1, { message: 'La capacidad por turno debe ser al menos 1' })
  @Max(500, { message: 'La capacidad por turno no puede superar 500' })
  maxPaxPerSlot?: number;
}

export class UpdateOwnRestaurantDto {
  @IsOptional()
  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  @MaxLength(1000, { message: 'La descripción no puede superar 1000 caracteres' })
  description?: string;

  @IsOptional()
  @IsString({ message: 'La dirección debe ser una cadena de texto' })
  @MinLength(3, { message: 'La dirección debe tener al menos 3 caracteres' })
  @MaxLength(255, { message: 'La dirección no puede superar 255 caracteres' })
  address?: string;

  @IsOptional()
  @IsString({ message: 'El bannerUrl debe ser una cadena de texto' })
  @MaxLength(500, { message: 'El bannerUrl no puede superar 500 caracteres' })
  bannerUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'maxPaxPerSlot debe ser un número entero' })
  @Min(1, { message: 'La capacidad por turno debe ser al menos 1' })
  @Max(500, { message: 'La capacidad por turno no puede superar 500' })
  maxPaxPerSlot?: number;
}

export class UpdateEntityStatusDto {
  @IsBoolean({ message: 'isActive debe ser un valor booleano' })
  isActive: boolean;
}

export class GetAdminRestaurantsQueryDto {
  @IsOptional()
  @IsUUID('4', { message: 'cityId debe ser un UUID válido' })
  cityId?: string;

  @IsOptional()
  @IsString({ message: 'search debe ser una cadena de texto' })
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page debe ser un número entero' })
  @Min(1, { message: 'page debe ser al menos 1' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit debe ser un número entero' })
  @Min(1, { message: 'limit debe ser al menos 1' })
  @Max(100, { message: 'limit no puede superar 100' })
  limit?: number;
}

