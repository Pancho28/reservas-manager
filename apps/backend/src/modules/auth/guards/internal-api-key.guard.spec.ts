import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { InternalApiKeyGuard } from './internal-api-key.guard';

interface MockHttpRequest {
  path?: string;
  url?: string;
  headers: Record<string, string | undefined>;
}

function createMockExecutionContext(req: MockHttpRequest): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => ({}),
      getNext: () => ({}),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('InternalApiKeyGuard (Unit Tests)', () => {
  let guard: InternalApiKeyGuard;
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.INTERNAL_API_KEY;
    delete process.env.GATEWAY_INTERNAL_API_KEY;
    guard = new InternalApiKeyGuard();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('debe permitir /api/v1/health y /health sin exigir X-Internal-Api-Key', () => {
    process.env.INTERNAL_API_KEY = 'secret-key-reservas-123';

    expect(
      guard.canActivate(createMockExecutionContext({ path: '/api/v1/health', headers: {} }))
    ).toBe(true);
    expect(
      guard.canActivate(createMockExecutionContext({ url: '/health?probe=1', headers: {} }))
    ).toBe(true);
  });

  it('debe rechazar con UnauthorizedException rutas públicas si falta X-Internal-Api-Key', () => {
    process.env.INTERNAL_API_KEY = 'secret-key-reservas-123';
    const ctx = createMockExecutionContext({
      path: '/api/v1/marketplace/cities',
      headers: {},
    });

    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it('debe rechazar con UnauthorizedException si X-Internal-Api-Key es incorrecta en registro público', () => {
    process.env.GATEWAY_INTERNAL_API_KEY = 'secret-key-reservas-123';
    const ctx = createMockExecutionContext({
      path: '/api/v1/auth/register',
      headers: { 'x-internal-api-key': 'clave-falsa' },
    });

    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it('debe permitir el paso cuando X-Internal-Api-Key coincide exactamente', () => {
    process.env.INTERNAL_API_KEY = 'secret-key-reservas-123';
    const ctx = createMockExecutionContext({
      path: '/api/v1/marketplace/restaurants',
      headers: { 'x-internal-api-key': 'secret-key-reservas-123' },
    });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('debe permitir el paso cuando no hay clave interna configurada en entorno de prueba', () => {
    const ctx = createMockExecutionContext({
      path: '/api/v1/reservations',
      headers: {},
    });

    expect(guard.canActivate(ctx)).toBe(true);
  });
});
