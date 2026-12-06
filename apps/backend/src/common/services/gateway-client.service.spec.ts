import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EMAIL_ALREADY_EXISTS_MESSAGE, ERROR_CODES } from '@reservas/shared';
import { GatewayClientService } from './gateway-client.service';
import { EmailAlreadyExistsException } from '../exceptions/email-already-exists.exception';

describe('GatewayClientService', () => {
  let service: GatewayClientService;
  const originalFetch = global.fetch;

  beforeEach(() => {
    const configMock = {
      get: jest.fn((key: string) => {
        if (key === 'GATEWAY_URL') return 'http://localhost:8000';
        if (key === 'GATEWAY_SECRET') return 'secret-test';
        if (key === 'GATEWAY_CLIENT_ID') return 'reservasmanager';
        return undefined;
      }),
    } as unknown as ConfigService;

    service = new GatewayClientService(configMock);
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  const samplePayload = {
    id: 'usr-1',
    email: 'repetido@correo.com',
    password: 'Password123!',
    fullName: 'Usuario Prueba',
  };

  it('debe lanzar EmailAlreadyExistsException si el Gateway responde 409 Conflict', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 409,
      statusText: 'Conflict',
      json: async () => ({ detail: 'email already registered' }),
    });

    await expect(service.registerUser(samplePayload)).rejects.toThrow(EmailAlreadyExistsException);

    try {
      await service.registerUser(samplePayload);
    } catch (err) {
      const exception = err as EmailAlreadyExistsException;
      expect(exception.getResponse()).toEqual(
        expect.objectContaining({
          code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
          message: EMAIL_ALREADY_EXISTS_MESSAGE,
        })
      );
    }
  });

  it('debe lanzar EmailAlreadyExistsException si el Gateway responde 400 pero el detalle indica correo ya existente', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      json: async () => ({ message: 'User email already exists in database [E-04]' }),
    });

    await expect(service.registerUser(samplePayload)).rejects.toThrow(EmailAlreadyExistsException);
  });

  it('debe mantener BadRequestException cuando el Gateway responde 400 por políticas de contraseña', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      json: async () => ({ detail: 'password too weak' }),
    });

    await expect(service.registerUser(samplePayload)).rejects.toThrow(BadRequestException);
  });
});

