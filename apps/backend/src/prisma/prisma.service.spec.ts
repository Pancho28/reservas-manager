import {
  DEFAULT_DB_CONNECTION_LIMIT,
  DEFAULT_DB_POOL_TIMEOUT,
  buildDatabaseUrlWithPoolLimits,
  resolvePositiveInt,
} from './prisma.service';

describe('PrismaService helpers de pool PostgreSQL (Par 2 compartido)', () => {
  describe('resolvePositiveInt', () => {
    it('retorna el fallback cuando el valor no está definido o es inválido', () => {
      expect(resolvePositiveInt(undefined, 10)).toBe(10);
      expect(resolvePositiveInt('', 10)).toBe(10);
      expect(resolvePositiveInt('  ', 10)).toBe(10);
      expect(resolvePositiveInt('0', 10)).toBe(10);
      expect(resolvePositiveInt('-5', 10)).toBe(10);
      expect(resolvePositiveInt('3.5', 10)).toBe(10);
      expect(resolvePositiveInt('abc', 10)).toBe(10);
    });

    it('retorna el entero positivo cuando es válido', () => {
      expect(resolvePositiveInt('5', 10)).toBe(5);
      expect(resolvePositiveInt(' 25 ', 10)).toBe(25);
    });
  });

  describe('buildDatabaseUrlWithPoolLimits', () => {
    const baseUrl =
      'postgresql://reservas_user:secret@localhost:5433/reservas_manager_db?schema=public';

    it('retorna undefined cuando rawUrl está ausente o vacío', () => {
      expect(buildDatabaseUrlWithPoolLimits(undefined)).toBeUndefined();
      expect(buildDatabaseUrlWithPoolLimits('')).toBeUndefined();
      expect(buildDatabaseUrlWithPoolLimits('   ')).toBeUndefined();
    });

    it('inyecta connection_limit=10 y pool_timeout=15 por defecto', () => {
      const result = buildDatabaseUrlWithPoolLimits(baseUrl);
      const parsed = new URL(result as string);

      expect(parsed.searchParams.get('schema')).toBe('public');
      expect(parsed.searchParams.get('connection_limit')).toBe(
        String(DEFAULT_DB_CONNECTION_LIMIT)
      );
      expect(parsed.searchParams.get('pool_timeout')).toBe(
        String(DEFAULT_DB_POOL_TIMEOUT)
      );
    });

    it('usa DATABASE_CONNECTION_LIMIT y DATABASE_POOL_TIMEOUT personalizados válidos', () => {
      const result = buildDatabaseUrlWithPoolLimits(baseUrl, '5', '20');
      const parsed = new URL(result as string);

      expect(parsed.searchParams.get('connection_limit')).toBe('5');
      expect(parsed.searchParams.get('pool_timeout')).toBe('20');
    });

    it('aplica fallback cuando DATABASE_CONNECTION_LIMIT o DATABASE_POOL_TIMEOUT son inválidos', () => {
      const result = buildDatabaseUrlWithPoolLimits(baseUrl, '0', 'abc');
      const parsed = new URL(result as string);

      expect(parsed.searchParams.get('connection_limit')).toBe('10');
      expect(parsed.searchParams.get('pool_timeout')).toBe('15');
    });

    it('preserva connection_limit y pool_timeout si ya vienen definidos en rawUrl', () => {
      const urlWithExplicit = `${baseUrl}&connection_limit=3&pool_timeout=8`;
      const result = buildDatabaseUrlWithPoolLimits(urlWithExplicit, '12', '30');
      const parsed = new URL(result as string);

      expect(parsed.searchParams.get('connection_limit')).toBe('3');
      expect(parsed.searchParams.get('pool_timeout')).toBe('8');
    });
  });
});
