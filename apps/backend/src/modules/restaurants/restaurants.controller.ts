import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ICity,
  IMarketplaceRestaurantsResponse,
  IRestaurantDetail,
  IRestaurantListItem,
  StaffRoleEnum,
  SystemRoleEnum,
} from '@reservas/shared';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RestaurantTenantGuard } from '../auth/guards/restaurant-tenant.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser, IUserContext } from '../auth/decorators/current-user.decorator';
import { RestaurantsService } from './restaurants.service';
import { GetMarketplaceRestaurantsQueryDto } from './dto/get-marketplace-restaurants-query.dto';
import {
  CreateRestaurantDto,
  GetAdminRestaurantsQueryDto,
  UpdateEntityStatusDto,
  UpdateOwnRestaurantDto,
  UpdateRestaurantDto,
} from './dto/restaurant-admin.dto';

function assertRestaurantAdminTenant(user: IUserContext): string {
  if (user?.staffRole !== StaffRoleEnum.RESTAURANT_ADMIN) {
    throw new ForbiddenException(
      'Solo el Administrador del Restaurante puede gestionar el perfil de su local.'
    );
  }
  if (!user.restaurantId) {
    throw new ForbiddenException('Contexto de restaurante requerido.');
  }
  return user.restaurantId;
}

@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get()
  async findAll(): Promise<IRestaurantListItem[]> {
    return this.restaurantsService.findAll();
  }

  @Get('admin')
  @UseGuards(ContextHeaderGuard, RolesGuard)
  @Roles(SystemRoleEnum.SUPERADMIN)
  async findAllAdmin(
    @Query() query: GetAdminRestaurantsQueryDto
  ): Promise<IMarketplaceRestaurantsResponse> {
    return this.restaurantsService.findAllRestaurantsAdmin(query);
  }

  @Get('me')
  @UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
  async getMyRestaurant(@CurrentUser() user: IUserContext): Promise<IRestaurantListItem> {
    return this.restaurantsService.getOwnRestaurant(assertRestaurantAdminTenant(user));
  }

  @Patch('me')
  @UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
  async updateMyRestaurant(
    @CurrentUser() user: IUserContext,
    @Body() dto: UpdateOwnRestaurantDto
  ): Promise<IRestaurantListItem> {
    return this.restaurantsService.updateOwnRestaurant(assertRestaurantAdminTenant(user), dto);
  }

  @Post()
  @UseGuards(ContextHeaderGuard, RolesGuard)
  @Roles(SystemRoleEnum.SUPERADMIN)
  async create(
    @Body() dto: CreateRestaurantDto
  ): Promise<IRestaurantListItem> {
    return this.restaurantsService.createRestaurant(dto);
  }

  @Patch(':id')
  @UseGuards(ContextHeaderGuard, RolesGuard)
  @Roles(SystemRoleEnum.SUPERADMIN)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateRestaurantDto
  ): Promise<IRestaurantListItem> {
    return this.restaurantsService.updateRestaurant(id, dto);
  }

  @Patch(':id/status')
  @UseGuards(ContextHeaderGuard, RolesGuard)
  @Roles(SystemRoleEnum.SUPERADMIN)
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateEntityStatusDto
  ): Promise<IRestaurantListItem> {
    return this.restaurantsService.updateRestaurantStatus(id, dto.isActive);
  }
}

@Controller('marketplace')
export class MarketplaceRestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get('cities')
  async getCities(): Promise<ICity[]> {
    return this.restaurantsService.getMarketplaceCities();
  }

  @Get('restaurants')
  async findAll(
    @Query() query: GetMarketplaceRestaurantsQueryDto
  ): Promise<IMarketplaceRestaurantsResponse> {
    return this.restaurantsService.findMarketplaceRestaurants(query);
  }

  @Get('restaurants/:slug')
  async findBySlug(@Param('slug') slug: string): Promise<IRestaurantDetail> {
    return this.restaurantsService.findPublicBySlug(slug);
  }
}
