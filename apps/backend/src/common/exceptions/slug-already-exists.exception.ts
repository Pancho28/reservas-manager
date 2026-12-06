import { ConflictException } from '@nestjs/common';
import { ERROR_CODES, SLUG_ALREADY_EXISTS_MESSAGE } from '@reservas/shared';

export class SlugAlreadyExistsException extends ConflictException {
  constructor(message = SLUG_ALREADY_EXISTS_MESSAGE) {
    super({
      statusCode: 409,
      code: ERROR_CODES.SLUG_ALREADY_EXISTS,
      error: 'Conflict',
      message,
    });
  }
}

