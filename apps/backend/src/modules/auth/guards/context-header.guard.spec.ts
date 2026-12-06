import { ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { ContextHeaderGuard } from './context-header.guard';
import { SystemRoleEnum } from '@reservas/shared';

describe('ContextHeaderGuard (Unit Tests)', () => {
  let guard: ContextHeaderGuard;
  let prismaService: any;
  const originalEnv = process.env;

  const VALID_USER_ID = '2b5584e2-1580-443c-be5f-33c1e67a44e0';
  const VALID_REST_ID = 'c1f7a290-75d1-4cb3-91ea-02a83e020001';

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.INTERNAL_API_KEY;

    prismaService = {
      user: {
        findUnique: jest.fn(),
      },
    };

    guard = new ContextHeaderGuard(prismaService);
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.clearAllMocks();
  });

  function createMockContext(headers: Record<string, string>): ExecutionContext {
    const request: any = {
      headers: { ...headers },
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

  describe('Validación de X-Internal-Api-Key perimetral', () => {
    it('debe rechazar con UnauthorizedException si INTERNAL_API_KEY está configurada y la cabecera no se suministra', async () => {
      process.env.INTERNAL_API_KEY = 'secret-perimetral-key-123';
      const context = createMockContext({
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'admin',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('debe rechazar con UnauthorizedException si INTERNAL_API_KEY está configurada y la cabecera no coincide', async () => {
      process.env.INTERNAL_API_KEY = 'secret-perimetral-key-123';
      const context = createMockContext({
        'x-internal-api-key': 'wrong-key',
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'admin',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('debe autorizar si INTERNAL_API_KEY está configurada y la cabecera coincide exactamente', async () => {
      process.env.INTERNAL_API_KEY = 'secret-perimetral-key-123';
      const context = createMockContext({
        'x-internal-api-key': 'secret-perimetral-key-123',
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'admin',
      });

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
    });
  });

  describe('Validación de Identidad y Mapeo de Roles', () => {
    it('debe rechazar si falta X-User-Id o X-User-Role', async () => {
      const context = createMockContext({
        'x-user-role': 'admin',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('debe rechazar con UnauthorizedException si X-User-Id no tiene formato UUID', async () => {
      const context = createMockContext({
        'x-user-id': 'franciscobravo890@gmail.com', // Email o string arbitrario no UUID
        'x-user-role': 'admin',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('debe rechazar con UnauthorizedException si X-Restaurant-Id no tiene formato UUID', async () => {
      const context = createMockContext({
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'user',
        'x-restaurant-id': 'invalid-restaurant-uuid',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('debe mapear X-User-Role: "admin" del Gateway a systemRole: SUPERADMIN en request.user y request.userContext', async () => {
      const context = createMockContext({
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'admin',
      });

      const result = await guard.canActivate(context);
      expect(result).toBe(true);

      const request = context.switchToHttp().getRequest() as any;
      expect(request.userContext).toEqual(
        expect.objectContaining({
          userId: VALID_USER_ID,
          role: SystemRoleEnum.SUPERADMIN,
          staffRole: undefined,
        })
      );
      expect(request.user).toEqual(request.userContext);
    });

    it('debe resolver X-User-Role: "user" consultando la tabla users en BD (STAFF)', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        systemRole: 'STAFF',
        isActive: true,
        staffAssignments: [{ id: 'assign-1' }],
      });

      const context = createMockContext({
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'user',
        'x-restaurant-id': VALID_REST_ID,
      });

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: VALID_USER_ID },
        select: {
          systemRole: true,
          isActive: true,
          staffAssignments: { where: { isActive: true }, select: { id: true } },
        },
      });

      const request = context.switchToHttp().getRequest() as any;
      expect(request.userContext.role).toBe(SystemRoleEnum.STAFF);
      expect(request.userContext.restaurantId).toBe(VALID_REST_ID);
      expect(request.userContext.staffRole).toBeUndefined(); // Nunca leído de headers
    });

    it('debe rechazar con ForbiddenException si el usuario está inactivo (isActive: false)', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        systemRole: 'STAFF',
        isActive: false,
        staffAssignments: [],
      });

      const context = createMockContext({
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'user',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    });

    it('debe rechazar con ForbiddenException si el usuario es STAFF pero no posee asignaciones activas', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        systemRole: 'STAFF',
        isActive: true,
        staffAssignments: [],
      });

      const context = createMockContext({
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'user',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    });

    it('debe asignar CUSTOMER por defecto si el usuario con rol "user" no existe aún en BD', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      const context = createMockContext({
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'user',
      });

      const result = await guard.canActivate(context);
      expect(result).toBe(true);

      const request = context.switchToHttp().getRequest() as any;
      expect(request.userContext.role).toBe(SystemRoleEnum.CUSTOMER);
    });

    it('NO debe leer ni mapear X-Staff-Role proveniente de headers perimetrales', async () => {
      const context = createMockContext({
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'admin',
        'x-staff-role': 'RESTAURANT_ADMIN', // Spoofed o cabecera que no debe leerse
      });

      await guard.canActivate(context);

      const request = context.switchToHttp().getRequest() as any;
      expect(request.userContext.staffRole).toBeUndefined();
    });

    it('debe rechazar roles desconocidos con UnauthorizedException', async () => {
      const context = createMockContext({
        'x-user-id': VALID_USER_ID,
        'x-user-role': 'invalid-unknown-role',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });
  });
});
