export const ERROR_CODES = {
  EMAIL_ALREADY_EXISTS: 'EMAIL_ALREADY_EXISTS',
  SLUG_ALREADY_EXISTS: 'SLUG_ALREADY_EXISTS',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const EMAIL_ALREADY_EXISTS_MESSAGE =
  'Este correo electrónico ya se encuentra registrado. Por favor utiliza otro correo.';

export const SLUG_ALREADY_EXISTS_MESSAGE =
  'El slug o identificador único ya se encuentra registrado. Por favor utiliza uno diferente.';

