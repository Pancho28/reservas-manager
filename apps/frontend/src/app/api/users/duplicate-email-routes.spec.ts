/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { EMAIL_ALREADY_EXISTS_MESSAGE, ERROR_CODES } from '@reservas/shared';
import { POST as postAdminUser } from './route';
import { POST as postStaffUser } from './staff/route';
import { POST as postRegisterCustomer } from '../auth/register/route';

jest.mock('next/headers', () => ({
  cookies: () => ({
    set: jest.fn(),
    get: jest.fn(),
  }),
}));

jest.mock('@/lib/context-headers', () => ({
  getGatewayBaseUrl: () => 'http://localhost:8000',
  getGatewayClientId: () => 'reservasmanager',
  getReservasGatewayUrl: (apiPath: string) =>
    `http://localhost:8000/reservas${apiPath.startsWith('/') ? apiPath : `/${apiPath}`}`,
  getPublicApiHeaders: () => ({
    'Content-Type': 'application/json',
    'X-Client-Id': 'reservasmanager',
  }),
  getContextHeaders: () => ({
    'Content-Type': 'application/json',
    'X-Client-Id': 'reservasmanager',
    Authorization: 'Bearer test-jwt',
  }),
}));

describe('Propagación de EMAIL_ALREADY_EXISTS (409) en Route Handlers BFF', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  function mockBackend409() {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({
        statusCode: 409,
        code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
        error: 'Conflict',
        message: EMAIL_ALREADY_EXISTS_MESSAGE,
      }),
    });
  }

  it('POST /api/users (Superadmin) debe propagar status 409, code EMAIL_ALREADY_EXISTS y el mensaje específico', async () => {
    mockBackend409();
    const req = new NextRequest('http://localhost:3000/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Gerardo Blanco',
        email: 'repetido@correo.com',
        targetRole: 'RESTAURANT_ADMIN',
        restaurantId: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
        tempPassword: 'Password123!',
      }),
    });

    const res = await postAdminUser(req);
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.code).toBe(ERROR_CODES.EMAIL_ALREADY_EXISTS);
    expect(body.message).toBe(EMAIL_ALREADY_EXISTS_MESSAGE);
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe(
      'http://localhost:8000/reservas/api/v1/users/admin'
    );
  });

  it('POST /api/users/staff (Restaurant Admin) debe propagar status 409, code EMAIL_ALREADY_EXISTS y el mensaje específico', async () => {
    mockBackend409();
    const req = new NextRequest('http://localhost:3000/api/users/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Sofía Martínez',
        email: 'repetido@correo.com',
        staffRole: 'HOSTESS',
        tempPassword: 'Password123!',
      }),
    });

    const res = await postStaffUser(req);
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.code).toBe(ERROR_CODES.EMAIL_ALREADY_EXISTS);
    expect(body.message).toBe(EMAIL_ALREADY_EXISTS_MESSAGE);
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe(
      'http://localhost:8000/reservas/api/v1/users/staff'
    );
  });

  it('POST /api/auth/register (Comensal) debe propagar status 409, code EMAIL_ALREADY_EXISTS y el mensaje específico', async () => {
    mockBackend409();
    const req = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Carlos Mendoza',
        email: 'repetido@correo.com',
        password: 'Password123!',
      }),
    });

    const res = await postRegisterCustomer(req);
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.code).toBe(ERROR_CODES.EMAIL_ALREADY_EXISTS);
    expect(body.message).toBe(EMAIL_ALREADY_EXISTS_MESSAGE);
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe(
      'http://localhost:8000/reservas/api/v1/auth/register'
    );
  });
});

