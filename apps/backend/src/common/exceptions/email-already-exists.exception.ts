import { ConflictException } from '@nestjs/common';
import { EMAIL_ALREADY_EXISTS_MESSAGE, ERROR_CODES } from '@reservas/shared';

export class EmailAlreadyExistsException extends ConflictException {
  constructor(message = EMAIL_ALREADY_EXISTS_MESSAGE) {
    super({
      statusCode: 409,
      code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
      error: 'Conflict',
      message,
    });
  }
}

