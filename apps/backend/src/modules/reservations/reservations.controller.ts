import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ICancelReservationResponse,
  ICreateReservationResponse,
  IGuestReservationLookupResponse,
  IManageReservationDetail,
  IReservationDetail,
  StaffRoleEnum,
  SystemRoleEnum,
} from '@reservas/shared';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { RestaurantTenantGuard } from '../auth/guards/restaurant-tenant.guard';
import { CurrentUser, IUserContext } from '../auth/decorators/current-user.decorator';
import {
  CancelReservationDto,
  CreateReservationDto,
  LookupGuestReservationsDto,
  RestaurantReservationsQueryDto,
  UpdateReservationStatusDto,
} from './dto/reservation.dto';
import { ReservationsService } from './reservations.service';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extractOptionalAuthenticatedUserId(headers: Record<string, string | undefined>): string | undefined {
  const userId = headers['x-user-id']?.trim();
  if (!userId) return undefined;

  const configuredApiKey = process.env.INTERNAL_API_KEY;
  if (configuredApiKey && headers['x-internal-api-key'] !== configuredApiKey) {
    throw new UnauthorizedException('Acceso no autorizado: clave interna inválida');
  }

  if (!UUID_REGEX.test(userId)) {
    throw new UnauthorizedException('El identificador X-User-Id debe ser un UUID válido');
  }

  return userId;
}

function assertRestaurantStaffContext(user: IUserContext): string {
  const allowedStaffRoles: StaffRoleEnum[] = [
    StaffRoleEnum.RESTAURANT_ADMIN,
    StaffRoleEnum.HOSTESS,
    StaffRoleEnum.WAITER,
    StaffRoleEnum.CASHIER,
  ];

  const isAuthorized =
    user?.role === SystemRoleEnum.SUPERADMIN ||
    Boolean(user?.staffRole && allowedStaffRoles.includes(user.staffRole));

  if (!isAuthorized) {
    throw new ForbiddenException('No tienes permisos para acceder al libro de reservas del local.');
  }

  if (!user.restaurantId) {
    throw new ForbiddenException('Contexto de restaurante requerido.');
  }

  return user.restaurantId;
}

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Post()
  create(
    @Body() dto: CreateReservationDto,
    @Headers() headers: Record<string, string | undefined>
  ): Promise<ICreateReservationResponse> {
    const userId = extractOptionalAuthenticatedUserId(headers);
    return this.reservationsService.createReservation(dto, userId);
  }

  @Get('manage/:token')
  async getByManageToken(@Param('token') token: string): Promise<IManageReservationDetail> {
    return this.reservationsService.getReservationByManageToken(token);
  }

  @Patch('manage/:token/cancel')
  async cancelByToken(
    @Param('token') token: string,
    @Body() dto: CancelReservationDto
  ): Promise<ICancelReservationResponse> {
    return this.reservationsService.cancelReservationByToken(token, dto);
  }

  @Post('manage/lookup')
  @HttpCode(HttpStatus.OK)
  async lookupGuestReservations(
    @Body() dto: LookupGuestReservationsDto
  ): Promise<IGuestReservationLookupResponse> {
    return this.reservationsService.lookupGuestReservationsByEmail(dto.email);
  }

  @Get('my')
  @UseGuards(ContextHeaderGuard)
  async getMyReservations(@CurrentUser() user: IUserContext): Promise<IReservationDetail[]> {
    return this.reservationsService.getCustomerReservations(user.userId);
  }

  @Get('restaurant')
  @UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
  async getRestaurantReservations(
    @CurrentUser() user: IUserContext,
    @Query() query: RestaurantReservationsQueryDto
  ): Promise<IReservationDetail[]> {
    return this.reservationsService.getRestaurantReservations(
      assertRestaurantStaffContext(user),
      query
    );
  }

  @Patch(':id/status')
  @UseGuards(ContextHeaderGuard, RestaurantTenantGuard)
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IUserContext,
    @Body() dto: UpdateReservationStatusDto
  ): Promise<IReservationDetail> {
    return this.reservationsService.updateReservationStatus(
      assertRestaurantStaffContext(user),
      id,
      dto.status
    );
  }
}
