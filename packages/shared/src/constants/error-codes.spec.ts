import {
  ERROR_CODES,
  EMAIL_ALREADY_EXISTS_MESSAGE,
  IApiErrorResponse,
} from '../index.js';

describe('Domain Error Codes & Messages (@reservas/shared)', () => {
  it('debe exponer el código único EMAIL_ALREADY_EXISTS y el mensaje específico de correo duplicado', () => {
    expect(ERROR_CODES.EMAIL_ALREADY_EXISTS).toBe('EMAIL_ALREADY_EXISTS');
    expect(EMAIL_ALREADY_EXISTS_MESSAGE).toBe(
      'Este correo electrónico ya se encuentra registrado. Por favor utiliza otro correo.'
    );
  });

  it('debe permitir adjuntar la propiedad opcional code en IApiErrorResponse', () => {
    const sampleError: IApiErrorResponse = {
      statusCode: 409,
      code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
      error: 'Conflict',
      message: EMAIL_ALREADY_EXISTS_MESSAGE,
      timestamp: '2026-11-01T23:35:00.000Z',
      path: '/api/v1/users/admin',
    };

    expect(sampleError.code).toBe('EMAIL_ALREADY_EXISTS');
  });
});

