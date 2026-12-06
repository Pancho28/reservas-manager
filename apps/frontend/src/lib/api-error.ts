import { EMAIL_ALREADY_EXISTS_MESSAGE, ERROR_CODES } from '@reservas/shared';

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

export function isEmailAlreadyExistsError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: unknown; status?: unknown };
  return (
    candidate.code === ERROR_CODES.EMAIL_ALREADY_EXISTS || candidate.status === 409
  );
}

export function resolveEmailAlreadyExistsMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return EMAIL_ALREADY_EXISTS_MESSAGE;
}

export function extractDuplicateEmailResponse(
  status: number,
  data: Record<string, unknown>
): { statusCode: 409; code: string; error: 'Conflict'; message: string } | null {
  const isDuplicate =
    status === 409 || data.code === ERROR_CODES.EMAIL_ALREADY_EXISTS;
  if (!isDuplicate) return null;

  return {
    statusCode: 409,
    code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
    error: 'Conflict',
    message:
      typeof data.message === 'string' && data.message.trim()
        ? data.message
        : EMAIL_ALREADY_EXISTS_MESSAGE,
  };
}
