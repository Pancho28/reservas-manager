import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

interface HttpRequestLike {
  path?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
}

function isHealthPath(req: HttpRequestLike): boolean {
  const rawPath = (req.path || req.url || '').split('?')[0].replace(/\/+$/, '');
  return rawPath === '/health' || rawPath === '/api/v1/health';
}

function readHeaderValue(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

/**
 * Guard global perimetral que exige X-Internal-Api-Key en el 100% de rutas
 * (públicas y privadas), exceptuando únicamente el endpoint de healthcheck.
 */
@Injectable()
export class InternalApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<HttpRequestLike>();
    if (isHealthPath(request)) {
      return true;
    }

    const configuredApiKey =
      process.env.INTERNAL_API_KEY || process.env.GATEWAY_INTERNAL_API_KEY;
    if (!configuredApiKey) {
      return true;
    }

    const incomingApiKey = readHeaderValue(request.headers['x-internal-api-key']);
    if (!incomingApiKey || incomingApiKey !== configuredApiKey) {
      throw new UnauthorizedException(
        'Acceso no autorizado: Clave de API interna no suministrada o inválida'
      );
    }

    return true;
  }
}
