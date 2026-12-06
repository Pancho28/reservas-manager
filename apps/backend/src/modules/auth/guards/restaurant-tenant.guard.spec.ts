import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { RestaurantTenantGuard } from './restaurant-tenant.guard';
import { SystemRoleEnum, StaffRoleEnum } from '@reservas/shared';

describe('RestaurantTenantGuard (Unit Tests)', () => {
  let guard: RestaurantTenantGuard;
  let prismaService: any;

  beforeEach(() => {
    prismaService = {
      restaurantStaff: {
        findFirst: jest.fn(),
      },
    };

    guard = new RestaurantTenantGuard(prismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  function createMockContext(
    userContext?: any,
    options: {
      headers?: Record<string, string>;
      params?: Record<string, string>;
      query?: Record<string, string>;
      body?: any;
    } = {}
  ): ExecutionContext {
    const request: any = {
      headers: options.headers || {},
      params: options.params || {},
      query: options.query || {},
      body: options.body || {},
      userContext,
      user: userContext,
    };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => ({}),
        getNext: () => ({}),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  }

  it('debe lanzar ForbiddenException si el contexto de usuario no está inicializado', async () => {
    const context = createMockContext(undefined);
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it('debe otorgar acceso irrestricto si el rol del usuario es SUPERADMIN', async () => {
    const context = createMockContext({
      userId: 'superadmin-1',
      role: SystemRoleEnum.SUPERADMIN,
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prismaService.restaurantStaff.findFirst).not.toHaveBeenCalled();
  });

  it('debe permitir el paso si no se especifica ningún restaurante objetivo', async () => {
    const context = createMockContext({
      userId: 'user-1',
      role: SystemRoleEnum.STAFF,
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prismaService.restaurantStaff.findFirst).not.toHaveBeenCalled();
  });

  it('debe lanzar ForbiddenException si el restaurantId del contexto difiere del objetivo (violación multi-tenant)', async () => {
    const context = createMockContext(
      {
        userId: 'user-1',
        role: SystemRoleEnum.STAFF,
        restaurantId: 'rest-assigned-1',
      },
      {
        params: { restaurantId: 'rest-target-2' },
      }
    );

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it('debe consultar restaurant_staff en BD para validar asignación y resolver staffRole real', async () => {
    prismaService.restaurantStaff.findFirst.mockResolvedValue({
      id: 'staff-assign-1',
      userId: 'user-staff-1',
      restaurantId: 'rest-123',
      staffRole: 'RESTAURANT_ADMIN',
      isActive: true,
    });

    const userContext = {
      userId: 'user-staff-1',
      role: SystemRoleEnum.STAFF,
    };

    const context = createMockContext(userContext, {
      headers: { 'x-restaurant-id': 'rest-123' },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);

    expect(prismaService.restaurantStaff.findFirst).toHaveBeenCalledWith({
      where: {
        userId: 'user-staff-1',
        restaurantId: 'rest-123',
        isActive: true,
      },
    });

    const request = context.switchToHttp().getRequest() as any;
    expect(request.userContext.staffRole).toBe(StaffRoleEnum.RESTAURANT_ADMIN);
    expect(request.userContext.restaurantId).toBe('rest-123');
    expect(request.user.staffRole).toBe(StaffRoleEnum.RESTAURANT_ADMIN);
  });

  it('debe lanzar ForbiddenException si no existe asignación laboral activa para ese restaurante', async () => {
    prismaService.restaurantStaff.findFirst.mockResolvedValue(null);

    const context = createMockContext(
      {
        userId: 'user-imposter',
        role: SystemRoleEnum.STAFF,
      },
      {
        headers: { 'x-restaurant-id': 'rest-unauthorized' },
      }
    );

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });
});
