const redisConstructorMock = jest.fn().mockImplementation(() => ({
  zadd: jest.fn().mockResolvedValue(1),
  quit: jest.fn().mockResolvedValue('OK'),
  status: 'ready',
}));

jest.mock('ioredis', () => ({
  __esModule: true,
  default: redisConstructorMock,
}));

import {
  DEFAULT_REDIS_DB,
  DEFAULT_REDIS_PORT,
  RedisDelayedReviewQueue,
  resolveRedisDbIndex,
  resolveRedisPort,
} from './review-queue.module';

describe('ReviewQueueModule selección explícita de índice Redis (0..15)', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    redisConstructorMock.mockClear();
    process.env = { ...originalEnv };
    delete process.env.REDIS_URL;
    delete process.env.REDIS_HOST;
    delete process.env.REDIS_PORT;
    delete process.env.REDIS_DB;
    delete process.env.REDIS_PASSWORD;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('resolveRedisDbIndex', () => {
    it('retorna 0 cuando está vacío, fuera de rango 0..15 o no numérico', () => {
      expect(resolveRedisDbIndex(undefined)).toBe(DEFAULT_REDIS_DB);
      expect(resolveRedisDbIndex('')).toBe(0);
      expect(resolveRedisDbIndex('-1')).toBe(0);
      expect(resolveRedisDbIndex('16')).toBe(0);
      expect(resolveRedisDbIndex('1.5')).toBe(0);
      expect(resolveRedisDbIndex('abc')).toBe(0);
    });

    it('acepta índices válidos en el rango 0..15', () => {
      expect(resolveRedisDbIndex('0')).toBe(0);
      expect(resolveRedisDbIndex('1')).toBe(1);
      expect(resolveRedisDbIndex(' 15 ')).toBe(15);
    });
  });

  describe('resolveRedisPort', () => {
    it('retorna 6379 ante valores ausentes o inválidos y parsea puertos válidos', () => {
      expect(resolveRedisPort(undefined)).toBe(DEFAULT_REDIS_PORT);
      expect(resolveRedisPort('0')).toBe(6379);
      expect(resolveRedisPort('abc')).toBe(6379);
      expect(resolveRedisPort('6380')).toBe(6380);
    });
  });

  describe('RedisDelayedReviewQueue constructor', () => {
    it('conecta por REDIS_HOST/REDIS_PORT aplicando REDIS_DB=0 explícito', () => {
      process.env.REDIS_HOST = 'localhost';
      process.env.REDIS_PORT = '6380';
      process.env.REDIS_DB = '0';

      new RedisDelayedReviewQueue();

      expect(redisConstructorMock).toHaveBeenCalledWith({
        host: 'localhost',
        port: 6380,
        db: 0,
        lazyConnect: true,
        maxRetriesPerRequest: 1,
      });
    });

    it('aplica REDIS_DB=3 y REDIS_PASSWORD al conectar por host/port', () => {
      process.env.REDIS_HOST = '127.0.0.1';
      process.env.REDIS_DB = '3';
      process.env.REDIS_PASSWORD = 'sec';

      new RedisDelayedReviewQueue();

      expect(redisConstructorMock).toHaveBeenCalledWith({
        host: '127.0.0.1',
        port: 6379,
        db: 3,
        password: 'sec',
        lazyConnect: true,
        maxRetriesPerRequest: 1,
      });
    });

    it('propaga db explícito cuando coexisten REDIS_URL y REDIS_DB', () => {
      process.env.REDIS_URL = 'redis://:sec@localhost:6380/0';
      process.env.REDIS_DB = '2';

      new RedisDelayedReviewQueue();

      expect(redisConstructorMock).toHaveBeenCalledWith('redis://:sec@localhost:6380/0', {
        db: 2,
        lazyConnect: true,
        maxRetriesPerRequest: 1,
      });
    });
  });
});
