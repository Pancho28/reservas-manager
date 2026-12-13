/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { POST } from './route';
import { SystemRoleEnum, StaffRoleEnum } from '@reservas/shared';

const mockSetCookie = jest.fn();

jest.mock('next/headers', () => ({
  cookies: () => ({
    set: mockSetCookie,
  }),
}));

describe('POST /api/auth/login (Categorización de Errores y Roles)', () => {
  const originalFetch = global.fetch;
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.BFF_TRUST_SECRET;
    delete process.env.BFF_TRUSTED_PROXY_HOPS;
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env = originalEnv;
    jest.restoreAllMocks();
  });

  function buildRequest(body: Record<string, unknown>, extraHeaders: Record<string, string> = {}): NextRequest {
    return new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...extraHeaders },
      body: JSON.stringify(body),
    });
  }

  it('debe categorizar 401 del Gateway con mensaje amigable de credenciales sin códigos técnicos', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Invalid credentials [E-08]' }),
    });

    const res = await POST(buildRequest({ email: 'user@mail.com', password: 'Password123' }));
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.message).toBe('Credenciales incorrectas. Por favor verifique su correo y contraseña.');
    expect(mockSetCookie).not.toHaveBeenCalled();
  });

  it('NUNCA debe degradar a CUSTOMER si NestJS falla con 500; debe revocar token y devolver 502', async () => {
    global.fetch = jest
      .fn()
      // 1. Gateway login exitoso
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          token: 'fake-jwt',
          id: '7eacbc8b-aed2-4d50-abaa-fd97a710e2aa',
          role: 'user',
        }),
      })
      // 2. NestJS sync OK
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ id: '7eacbc8b-aed2-4d50-abaa-fd97a710e2aa' }),
      })
      // 3. NestJS GET /users/me falla con 500
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () => 'Prisma Error',
      })
      // 4. Revocación en Gateway
      .mockResolvedValueOnce({ ok: true, status: 200 });

    const res = await POST(buildRequest({ email: 'peep@gmail.com', password: 'Password123' }));
    const data = await res.json();

    expect(res.status).toBe(502);
    expect(data.message).toContain('No fue posible recuperar el rol y permisos');
    expect(mockSetCookie).not.toHaveBeenCalled();
  });

  it('debe rechazar con 403 y revocar sesión si la cuenta está inactiva o es STAFF sin asignaciones activas', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          token: 'fake-jwt',
          id: 'cb048e9d-92fc-4797-ab45-4c5ebc964e6c',
          role: 'user',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ id: 'cb048e9d-92fc-4797-ab45-4c5ebc964e6c' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: 'cb048e9d-92fc-4797-ab45-4c5ebc964e6c',
          email: 'lala@gmail.com',
          fullName: 'LALA',
          systemRole: SystemRoleEnum.STAFF,
          isActive: true,
          staffAssignments: [],
        }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200 });

    const res = await POST(buildRequest({ email: 'lala@gmail.com', password: 'Password123' }));
    const data = await res.json();

    expect(res.status).toBe(403);
    expect(data.message).toBe('Tu cuenta se encuentra inactiva. Contacta al administrador.');
    expect(mockSetCookie).not.toHaveBeenCalled();
  });

  it('debe preservar el rol real de personal (ej. RESTAURANT_ADMIN) en la cookie y respuesta', async () => {
    const mockProfile = {
      id: '7eacbc8b-aed2-4d50-abaa-fd97a710e2aa',
      email: 'peep@gmail.com',
      fullName: 'PEEP',
      systemRole: SystemRoleEnum.STAFF,
      isActive: true,
      staffAssignments: [
        {
          id: 'assign-1',
          restaurantId: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
          restaurantName: 'Bistró Central',
          staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
          isActive: true,
        },
      ],
    };

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          token: 'valid-jwt',
          id: mockProfile.id,
          role: 'user',
        }),
      })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ id: mockProfile.id }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => mockProfile });

    const res = await POST(buildRequest({ email: 'peep@gmail.com', password: 'Password123' }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.user.systemRole).toBe(SystemRoleEnum.STAFF);
    expect(data.user.staffAssignments[0].staffRole).toBe(StaffRoleEnum.RESTAURANT_ADMIN);
    expect(mockSetCookie).toHaveBeenCalledTimes(2);

    const fetchCalls = (global.fetch as jest.Mock).mock.calls;
    expect(fetchCalls[0][0]).toBe('http://localhost:8000/auth/login');
    expect(fetchCalls[1][0]).toBe('http://localhost:8000/reservas/api/v1/users/sync');
    expect(fetchCalls[2][0]).toBe('http://localhost:8000/reservas/api/v1/users/me');

    const syncHeaders = fetchCalls[1][1].headers as Record<string, string>;
    expect(syncHeaders['Authorization']).toBe('Bearer valid-jwt');
    expect(syncHeaders['X-Client-Id']).toBe('reservasmanager');
    expect(syncHeaders['X-Internal-Api-Key']).toBeUndefined();
    expect(syncHeaders['X-User-Id']).toBeUndefined();
    expect(syncHeaders['X-User-Role']).toBeUndefined();
  });

  it('debe propagar X-Bff-Trust-Secret y X-Forwarded-Client-Ip hacia /auth/login en el Gateway', async () => {
    process.env.BFF_TRUST_SECRET = 'bff-login-secret';

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Invalid credentials [E-08]' }),
    });

    await POST(
      buildRequest(
        { email: 'user@mail.com', password: 'Password123' },
        { 'x-forwarded-for': '1.1.1.1, 203.0.113.42' }
      )
    );

    const fetchCalls = (global.fetch as jest.Mock).mock.calls;
    expect(fetchCalls[0][0]).toBe('http://localhost:8000/auth/login');
    const loginHeaders = fetchCalls[0][1].headers as Record<string, string>;
    expect(loginHeaders['X-Bff-Trust-Secret']).toBe('bff-login-secret');
    expect(loginHeaders['X-Forwarded-Client-Ip']).toBe('203.0.113.42');
  });
});

