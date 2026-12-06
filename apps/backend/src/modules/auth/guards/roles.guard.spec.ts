import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { SystemRoleEnum } from '@reservas/shared';

describe('RolesGuard (Unit Tests)', () => {
  let guard: RolesGuard;
  let reflector: jest.Mocked<Reflector>;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as any;

    guard = new RolesGuard(reflector);
  });

  function createMockContext(userContext?: any): ExecutionContext {
    const request: any = {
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

  it('debe permitir acceso si el endpoint no requiere ningún rol', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    const context = createMockContext({ role: SystemRoleEnum.CUSTOMER });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('debe permitir acceso irrestricto a SUPERADMIN aunque el endpoint exija otro rol', () => {
    reflector.getAllAndOverride.mockReturnValue([SystemRoleEnum.STAFF]);
    const context = createMockContext({ role: SystemRoleEnum.SUPERADMIN });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('debe permitir acceso si el usuario posee uno de los roles requeridos', () => {
    reflector.getAllAndOverride.mockReturnValue([SystemRoleEnum.STAFF, SystemRoleEnum.SUPERADMIN]);
    const context = createMockContext({ role: SystemRoleEnum.STAFF });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('debe lanzar ForbiddenException si el usuario no posee el rol requerido', () => {
    reflector.getAllAndOverride.mockReturnValue([SystemRoleEnum.SUPERADMIN]);
    const context = createMockContext({ role: SystemRoleEnum.CUSTOMER });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
