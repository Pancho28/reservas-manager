import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  EMAIL_ALREADY_EXISTS_MESSAGE,
  ERROR_CODES,
  SLUG_ALREADY_EXISTS_MESSAGE,
} from '@reservas/shared';
import { HttpExceptionFilter } from './http-exception.filter';
import { EmailAlreadyExistsException } from '../exceptions/email-already-exists.exception';
import { SlugAlreadyExistsException } from '../exceptions/slug-already-exists.exception';

function createMockArgumentsHost(url = '/api/v1/users/admin', method = 'POST') {
  const jsonMock = jest.fn();
  const statusMock = jest.fn().mockReturnValue({ json: jsonMock });
  const response = { status: statusMock };
  const request = { url, method };

  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, statusMock, jsonMock };
}

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
  });

  it('debe propagar el campo code y mensaje específico cuando recibe EmailAlreadyExistsException', () => {
    const { host, statusMock, jsonMock } = createMockArgumentsHost('/api/v1/users/admin');
    const exception = new EmailAlreadyExistsException();

    filter.catch(exception, host);

    expect(statusMock).toHaveBeenCalledWith(409);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
        message: EMAIL_ALREADY_EXISTS_MESSAGE,
        path: '/api/v1/users/admin',
      })
    );
  });

  it('debe mapear colisiones únicas de Prisma (P2002 sobre email) a 409 con code EMAIL_ALREADY_EXISTS', () => {
    const { host, statusMock, jsonMock } = createMockArgumentsHost('/api/v1/auth/register');
    const prismaUniqueError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`email`)',
      {
        code: 'P2002',
        clientVersion: '5.22.0',
        meta: { target: ['email'] },
      }
    );

    filter.catch(prismaUniqueError, host);

    expect(statusMock).toHaveBeenCalledWith(409);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
        message: EMAIL_ALREADY_EXISTS_MESSAGE,
      })
    );
  });

  it('debe mapear colisiones únicas de Prisma (P2002 sobre slug) a 409 con code SLUG_ALREADY_EXISTS', () => {
    const { host, statusMock, jsonMock } = createMockArgumentsHost('/api/v1/restaurants');
    const prismaUniqueError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`slug`)',
      {
        code: 'P2002',
        clientVersion: '5.22.0',
        meta: { target: ['slug'] },
      }
    );

    filter.catch(prismaUniqueError, host);

    expect(statusMock).toHaveBeenCalledWith(409);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        code: ERROR_CODES.SLUG_ALREADY_EXISTS,
        message: SLUG_ALREADY_EXISTS_MESSAGE,
      })
    );
  });

  it('no debe incluir code cuando la excepción HTTP estándar no lo define', () => {
    const { host, statusMock, jsonMock } = createMockArgumentsHost('/api/v1/users/staff');
    const exception = new BadRequestException('Formato inválido');

    filter.catch(exception, host);

    expect(statusMock).toHaveBeenCalledWith(400);
    const body = jsonMock.mock.calls[0][0] as Record<string, unknown>;
    expect(body.code).toBeUndefined();
    expect(body.message).toBe('Formato inválido');
  });
});

