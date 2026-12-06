import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class GetMarketplaceRestaurantsQueryDto {
  @IsOptional()
  @IsString({ message: 'citySlug debe ser una cadena de texto' })
  citySlug?: string;

  @IsOptional()
  @IsString({ message: 'search debe ser una cadena de texto' })
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page debe ser un número entero' })
  @Min(1, { message: 'page debe ser mayor o igual a 1' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit debe ser un número entero' })
  @Min(1, { message: 'limit debe ser mayor o igual a 1' })
  @Max(50, { message: 'limit no puede superar 50 elementos' })
  limit?: number;
}

