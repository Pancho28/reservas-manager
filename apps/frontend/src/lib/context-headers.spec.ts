/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import {
  getContextHeaders,
  getGatewayBaseUrl,
  getGatewayClientId,
  getPublicApiHeaders,
  getReservasGatewayUrl,
} from './context-headers';
import { SystemRoleEnum, StaffRoleEnum } from '@reservas/shared';

const mockGetCookie = jest.fn();

jest.mock('next/headers', () => ({
  cookies: () => ({
    get: (name: string) => mockGetCookie(name),
  }),
}));

describe('context-headers & Gateway BFF helpers', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.GATEWAY_URL;
    delete process.env.NEXT_PUBLIC_GATEWAY_URL;
    delete process.env.GATEWAY_CLIENT_ID;
    delete process.env.BFF_TRUST_SECRET;
    delete process.env.BFF_TRUSTED_PROXY_HOPS;
    process.env.INTERNAL_API_KEY = 'secret-that-must-not-be-sent';
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('debe construir URLs hacia el prefijo /reservas del API Gateway', () => {
    expect(getGatewayBaseUrl()).toBe('http://localhost:8000');
    expect(getGatewayClientId()).toBe('reservasmanager');
    expect(getReservasGatewayUrl('/api/v1/users')).toBe(
      'http://localhost:8000/reservas/api/v1/users'
    );
    expect(getReservasGatewayUrl('api/v1/marketplace/cities')).toBe(
      'http://localhost:8000/reservas/api/v1/marketplace/cities'
    );
  });

  it('getPublicApiHeaders debe enviar X-Client-Id, propagar X-Forwarded-For/X-Timezone y omitir X-Internal-Api-Key', () => {
    const req = new NextRequest('http://localhost:3000/api/marketplace/cities', {
      headers: {
        'x-forwarded-for': '203.0.113.10, 10.0.0.1',
        'x-timezone': 'America/Caracas',
      },
    });

    const headers = getPublicApiHeaders(req);

    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['X-Client-Id']).toBe('reservasmanager');
    expect(headers['X-Forwarded-For']).toBe('203.0.113.10, 10.0.0.1');
    expect(headers['X-Timezone']).toBe('America/Caracas');
    expect(headers['X-Internal-Api-Key']).toBeUndefined();
  });

  it('getContextHeaders debe inyectar Bearer token, X-Client-Id y X-Restaurant-Id sin X-Internal-Api-Key, X-User-Id, X-User-Role ni X-Staff-Role', () => {
    const profile = {
      id: '7eacbc8b-aed2-4d50-abaa-fd97a710e2aa',
      email: 'peep@gmail.com',
      fullName: 'PEEP',
      systemRole: SystemRoleEnum.STAFF,
      staffAssignments: [
        {
          id: 'assign-1',
          restaurantId: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
          staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
          isActive: true,
        },
      ],
    };

    mockGetCookie.mockImplementation((name: string) => {
      if (name === 'session_token') return { value: 'jwt-token-123' };
      if (name === 'user_profile') return { value: JSON.stringify(profile) };
      return undefined;
    });

    const req = new NextRequest('http://localhost:3000/api/floor-management/layout', {
      headers: { 'x-real-ip': '198.51.100.7' },
    });

    const headers = getContextHeaders(req);

    expect(headers['Authorization']).toBe('Bearer jwt-token-123');
    expect(headers['X-Client-Id']).toBe('reservasmanager');
    expect(headers['X-Restaurant-Id']).toBe('f5e9d381-8b01-441f-a2e1-4c5b6a789012');
    expect(headers['X-Forwarded-For']).toBe('198.51.100.7');
    expect(headers['X-Internal-Api-Key']).toBeUndefined();
    expect(headers['X-User-Id']).toBeUndefined();
    expect(headers['X-User-Role']).toBeUndefined();
    expect(headers['X-Staff-Role']).toBeUndefined();
  });

  it('debe inyectar X-Bff-Trust-Secret y X-Forwarded-Client-Ip tomando la IP desde la derecha (hops=1 por defecto)', () => {
    process.env.BFF_TRUST_SECRET = 'secret-bff-123';

    const req = new NextRequest('http://localhost:3000/api/auth/login', {
      headers: {
        'x-forwarded-for': '1.1.1.1, 198.51.100.50',
      },
    });

    const headers = getPublicApiHeaders(req);

    expect(headers['X-Bff-Trust-Secret']).toBe('secret-bff-123');
    expect(headers['X-Forwarded-Client-Ip']).toBe('198.51.100.50');
  });

  it('debe respetar BFF_TRUSTED_PROXY_HOPS=2 extrayendo la IP correcta desde la derecha', () => {
    process.env.BFF_TRUST_SECRET = 'secret-bff-123';
    process.env.BFF_TRUSTED_PROXY_HOPS = '2';

    const req = new NextRequest('http://localhost:3000/api/auth/login', {
      headers: {
        'x-forwarded-for': '9.9.9.9, 198.51.100.50, 10.0.0.1',
      },
    });

    const headers = getPublicApiHeaders(req);

    expect(headers['X-Bff-Trust-Secret']).toBe('secret-bff-123');
    expect(headers['X-Forwarded-Client-Ip']).toBe('198.51.100.50');
  });

  it('NO debe inyectar X-Bff-Trust-Secret ni X-Forwarded-Client-Ip cuando BFF_TRUST_SECRET está ausente', () => {
    const req = new NextRequest('http://localhost:3000/api/auth/login', {
      headers: {
        'x-forwarded-for': '198.51.100.50',
      },
    });

    const headers = getPublicApiHeaders(req);

    expect(headers['X-Bff-Trust-Secret']).toBeUndefined();
    expect(headers['X-Forwarded-Client-Ip']).toBeUndefined();
  });

  it('NO debe inyectar cabeceras BFF cuando la IP extraída es inválida o contiene CRLF', () => {
    process.env.BFF_TRUST_SECRET = 'secret-bff-123';

    const reqInvalid = new NextRequest('http://localhost:3000/api/auth/login', {
      headers: {
        'x-forwarded-for': 'not-an-ip',
      },
    });
    const headersInvalid = getPublicApiHeaders(reqInvalid);
    expect(headersInvalid['X-Bff-Trust-Secret']).toBeUndefined();
    expect(headersInvalid['X-Forwarded-Client-Ip']).toBeUndefined();

    const reqRealInvalid = new NextRequest('http://localhost:3000/api/auth/login', {
      headers: {
        'x-real-ip': '198.51.100.77',
      },
    });
    const headersRealValid = getPublicApiHeaders(reqRealInvalid);
    expect(headersRealValid['X-Bff-Trust-Secret']).toBe('secret-bff-123');
    expect(headersRealValid['X-Forwarded-Client-Ip']).toBe('198.51.100.77');

    const reqWithCRLF = {
      headers: {
        get: (name: string) => (name === 'x-real-ip' ? '1.2.3.4\r\nX-Evil: 1' : null),
      },
    } as unknown as NextRequest;
    const reqFallbackRealInvalid = getPublicApiHeaders(reqWithCRLF);
    expect(reqFallbackRealInvalid['X-Bff-Trust-Secret']).toBeUndefined();
    expect(reqFallbackRealInvalid['X-Forwarded-Client-Ip']).toBeUndefined();
  });
});
