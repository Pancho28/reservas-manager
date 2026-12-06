const redisConstructorMock = jest.fn().mockImplementation(() => ({
  connect: jest.fn().mockResolvedValue(undefined),
  ping: jest.fn().mockResolvedValue('PONG'),
  quit: jest.fn().mockResolvedValue('OK'),
  disconnect: jest.fn(),
}));

jest.mock('ioredis', () => ({
  __esModule: true,
  default: redisConstructorMock,
}));

import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { HealthService } from './health.service';

describe('HealthService', () => {
  let mockPrisma: Pick<PrismaService, '$queryRawUnsafe'>;
  let mockConfig: Pick<ConfigService, 'get'>;

  beforeEach(() => {
    redisConstructorMock.mockClear();
    mockPrisma = {
      $queryRawUnsafe: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    };
  });

  it('debe conectar a Redis usando directamente REDIS_URL cuando está definida', async () => {
    const redisUrl = 'redis://:secret_pass@redis.railway.internal:6379/0';
    mockConfig = {
      get: jest.fn((key: string, defaultVal?: unknown) => {
        if (key === 'REDIS_URL') return redisUrl;
        return defaultVal;
      }) as ConfigService['get'],
    };

    const service = new HealthService(
      mockPrisma as PrismaService,
      mockConfig as ConfigService
    );

    const result = await service.check();

    expect(result).toEqual({ isHealthy: true });
    expect(redisConstructorMock).toHaveBeenCalledWith(
      redisUrl,
      expect.objectContaining({
        connectTimeout: 2000,
        lazyConnect: true,
      })
    );
  });

  it('debe hacer fallback a REDIS_HOST y REDIS_PORT cuando REDIS_URL no está definida', async () => {
    mockConfig = {
      get: jest.fn((key: string, defaultVal?: unknown) => {
        if (key === 'REDIS_HOST') return '127.0.0.1';
        if (key === 'REDIS_PORT') return 6380;
        if (key === 'REDIS_PASSWORD') return 'local_pass';
        return defaultVal;
      }) as ConfigService['get'],
    };

    const service = new HealthService(
      mockPrisma as PrismaService,
      mockConfig as ConfigService
    );

    const result = await service.check();

    expect(result).toEqual({ isHealthy: true });
    expect(redisConstructorMock).toHaveBeenCalledWith(
      expect.objectContaining({
        host: '127.0.0.1',
        port: 6380,
        password: 'local_pass',
      })
    );
  });
});
