import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SystemRoleEnum, ICity } from '@reservas/shared';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RestaurantsService } from './restaurants.service';
import { CreateCityDto, UpdateCityDto } from './dto/city-admin.dto';
import { UpdateEntityStatusDto } from './dto/restaurant-admin.dto';

@Controller('cities')
@UseGuards(ContextHeaderGuard, RolesGuard)
@Roles(SystemRoleEnum.SUPERADMIN)
export class CitiesAdminController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get('admin')
  async findAllAdmin(): Promise<ICity[]> {
    return this.restaurantsService.findAllCitiesAdmin();
  }

  @Post()
  async createCity(@Body() dto: CreateCityDto): Promise<ICity> {
    return this.restaurantsService.createCity(dto);
  }

  @Patch(':id')
  async updateCity(
    @Param('id') id: string,
    @Body() dto: UpdateCityDto
  ): Promise<ICity> {
    return this.restaurantsService.updateCity(id, dto);
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateEntityStatusDto
  ): Promise<ICity> {
    return this.restaurantsService.updateCityStatus(id, dto.isActive);
  }
}

