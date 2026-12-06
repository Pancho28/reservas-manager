import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';
import { middleware } from './middleware';

jest.mock('next/server', () => ({
  NextResponse: {
    next: jest.fn(() => ({ type: 'next' })),
    redirect: jest.fn((url: URL) => ({ type: 'redirect', location: url.toString() })),
  },
}));

function buildMockRequest(
  pathname: string,
  sessionToken?: string,
  profile?: {
    systemRole: SystemRoleEnum;
    staffAssignments?: Array<{
      restaurantId: string;
      staffRole: StaffRoleEnum;
      isActive: boolean;
    }>;
  }
): NextRequest {
  const cookieValues: Record<string, string> = {};
  if (sessionToken) cookieValues.session_token = sessionToken;
  if (profile) cookieValues.user_profile = JSON.stringify(profile);

  return {
    url: `http://localhost:3000${pathname}`,
    nextUrl: { pathname },
    cookies: {
      get: (name: string) =>
        cookieValues[name] ? { value: cookieValues[name] } : undefined,
    },
  } as unknown as NextRequest;
}

describe('middleware RBAC', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('debe permitir acceso libre a rutas públicas del marketplace', () => {
    middleware(buildMockRequest('/'));
    middleware(buildMockRequest('/restaurantes/la-trattoria'));

    expect(NextResponse.next).toHaveBeenCalledTimes(2);
    expect(NextResponse.redirect).not.toHaveBeenCalled();
  });

  it('debe permitir al SUPERADMIN acceder a /admin/restaurantes y /admin/ciudades', () => {
    const superadmin = { systemRole: SystemRoleEnum.SUPERADMIN };
    middleware(buildMockRequest('/admin/restaurantes', 'token-123', superadmin));
    middleware(buildMockRequest('/admin/ciudades', 'token-123', superadmin));

    expect(NextResponse.next).toHaveBeenCalledTimes(2);
    expect(NextResponse.redirect).not.toHaveBeenCalled();
  });

  it('debe impedir que RESTAURANT_ADMIN acceda a /admin/restaurantes, /admin/ciudades y /admin/metricas', () => {
    const restaurantAdmin = {
      systemRole: SystemRoleEnum.STAFF,
      staffAssignments: [
        { restaurantId: 'rest-1', staffRole: StaffRoleEnum.RESTAURANT_ADMIN, isActive: true },
      ],
    };

    middleware(buildMockRequest('/admin/restaurantes', 'token-123', restaurantAdmin));
    middleware(buildMockRequest('/admin/ciudades', 'token-123', restaurantAdmin));
    middleware(buildMockRequest('/admin/metricas', 'token-123', restaurantAdmin));

    expect(NextResponse.redirect).toHaveBeenCalledTimes(3);
    expect(NextResponse.redirect).toHaveBeenCalledWith(
      new URL('http://localhost:3000/admin/usuarios')
    );
  });

  it('debe permitir al RESTAURANT_ADMIN acceder a /admin/mi-restaurante y /admin/pacing y bloquear a SUPERADMIN', () => {
    const restaurantAdmin = {
      systemRole: SystemRoleEnum.STAFF,
      staffAssignments: [
        { restaurantId: 'rest-1', staffRole: StaffRoleEnum.RESTAURANT_ADMIN, isActive: true },
      ],
    };
    const superadmin = { systemRole: SystemRoleEnum.SUPERADMIN };

    middleware(buildMockRequest('/admin/mi-restaurante', 'token-123', restaurantAdmin));
    middleware(buildMockRequest('/admin/pacing', 'token-123', restaurantAdmin));
    expect(NextResponse.next).toHaveBeenCalledTimes(2);

    middleware(buildMockRequest('/admin/mi-restaurante', 'token-123', superadmin));
    middleware(buildMockRequest('/admin/pacing', 'token-123', superadmin));
    expect(NextResponse.redirect).toHaveBeenCalledTimes(2);
    expect(NextResponse.redirect).toHaveBeenCalledWith(
      new URL('http://localhost:3000/admin/usuarios')
    );
  });

  it.each([StaffRoleEnum.HOSTESS, StaffRoleEnum.WAITER, StaffRoleEnum.CASHIER])(
    'debe redirigir a /hostess/sala cuando %s intenta acceder a rutas administrativas restringidas',
    (staffRole) => {
      const floorStaff = {
        systemRole: SystemRoleEnum.STAFF,
        staffAssignments: [{ restaurantId: 'rest-1', staffRole, isActive: true }],
      };

      middleware(buildMockRequest('/admin/restaurantes', 'token-123', floorStaff));
      middleware(buildMockRequest('/admin/ciudades', 'token-123', floorStaff));
      middleware(buildMockRequest('/admin/mi-restaurante', 'token-123', floorStaff));
      middleware(buildMockRequest('/admin/pacing', 'token-123', floorStaff));

      expect(NextResponse.redirect).toHaveBeenCalledTimes(4);
      expect(NextResponse.redirect).toHaveBeenCalledWith(
        new URL('http://localhost:3000/hostess/sala')
      );
    }
  );
});
