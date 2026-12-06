import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import {
  EMAIL_ALREADY_EXISTS_MESSAGE,
  ERROR_CODES,
  IApiErrorResponse,
  SLUG_ALREADY_EXISTS_MESSAGE,
} from '@reservas/shared';

interface ResolvedExceptionInfo {
  status: number;
  code?: string;
  errorName: string;
  message: string | string[];
}

function isPrismaEmailUniqueViolation(exception: unknown): boolean {
  if (!(exception instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (exception.code !== 'P2002') return false;

  const target = exception.meta?.target;
  if (Array.isArray(target)) return target.includes('email');
  if (typeof target === 'string') return target.toLowerCase().includes('email');
  return exception.message.toLowerCase().includes('email');
}

function isPrismaSlugUniqueViolation(exception: unknown): boolean {
  if (!(exception instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (exception.code !== 'P2002') return false;

  const target = exception.meta?.target;
  if (Array.isArray(target)) return target.includes('slug');
  if (typeof target === 'string') return target.toLowerCase().includes('slug');
  return exception.message.toLowerCase().includes('slug');
}

function resolveHttpExceptionInfo(exception: HttpException): ResolvedExceptionInfo {
  const status = exception.getStatus();
  const res = exception.getResponse();

  if (typeof res !== 'object' || res === null) {
    return { status, errorName: exception.name, message: exception.message };
  }

  const resObj = res as Record<string, unknown>;
  return {
    status,
    code: typeof resObj.code === 'string' ? resObj.code : undefined,
    errorName: (resObj.error as string) || exception.name,
    message: (resObj.message as string | string[]) || exception.message,
  };
}

function extractErrorInfo(exception: unknown): ResolvedExceptionInfo {
  if (isPrismaEmailUniqueViolation(exception)) {
    return {
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
      errorName: 'Conflict',
      message: EMAIL_ALREADY_EXISTS_MESSAGE,
    };
  }

  if (isPrismaSlugUniqueViolation(exception)) {
    return {
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.SLUG_ALREADY_EXISTS,
      errorName: 'Conflict',
      message: SLUG_ALREADY_EXISTS_MESSAGE,
    };
  }

  if (exception instanceof HttpException) {
    return resolveHttpExceptionInfo(exception);
  }

  if (exception instanceof Error) {
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      errorName: exception.name,
      message: exception.message,
    };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    errorName: 'Internal Server Error',
    message: 'Ha ocurrido un error inesperado en el servidor',
  };
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpExceptions');

  private logException(status: number, request: Request, message: unknown, exception: unknown): void {
    if (status >= 500) {
      this.logger.error(
        `[500 ERROR] Ruta: ${request.method} ${request.url} | Mensaje: ${JSON.stringify(message)}`,
        exception instanceof Error ? exception.stack : undefined
      );
      return;
    }

    this.logger.warn(
      `[${status} ADVERTENCIA] Ruta: ${request.method} ${request.url} | Detalle: ${JSON.stringify(message)}`
    );
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, code, errorName, message } = extractErrorInfo(exception);
    this.logException(status, request, message, exception);

    const errorResponse: IApiErrorResponse = {
      statusCode: status,
      ...(code ? { code } : {}),
      error: errorName,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    response.status(status).json(errorResponse);
  }
}
