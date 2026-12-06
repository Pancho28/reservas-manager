import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateCityDto {
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre de la ciudad es obligatorio' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El nombre no puede superar 100 caracteres' })
  name: string;

  @IsOptional()
  @IsString({ message: 'El slug debe ser una cadena de texto' })
  @MinLength(2, { message: 'El slug debe tener al menos 2 caracteres' })
  @MaxLength(120, { message: 'El slug no puede superar 120 caracteres' })
  slug?: string;

  @IsString({ message: 'El país debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El país es obligatorio' })
  @MinLength(2, { message: 'El país debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El país no puede superar 100 caracteres' })
  country: string;

  @IsOptional()
  @IsString({ message: 'La zona horaria debe ser una cadena de texto' })
  @MaxLength(50, { message: 'La zona horaria no puede superar 50 caracteres' })
  timezone?: string;
}

export class UpdateCityDto {
  @IsOptional()
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El nombre no puede superar 100 caracteres' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'El slug debe ser una cadena de texto' })
  @MinLength(2, { message: 'El slug debe tener al menos 2 caracteres' })
  @MaxLength(120, { message: 'El slug no puede superar 120 caracteres' })
  slug?: string;

  @IsOptional()
  @IsString({ message: 'El país debe ser una cadena de texto' })
  @MinLength(2, { message: 'El país debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El país no puede superar 100 caracteres' })
  country?: string;

  @IsOptional()
  @IsString({ message: 'La zona horaria debe ser una cadena de texto' })
  @MaxLength(50, { message: 'La zona horaria no puede superar 50 caracteres' })
  timezone?: string;
}

