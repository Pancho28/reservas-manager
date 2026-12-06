import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import Redis from 'ioredis';

export enum HealthErrorCode {
  DATABASE_DOWN = 'ERR_01',
  REDIS_DOWN = 'ERR_02',
  MULTIPLE_SUBSYSTEMS_DOWN = 'ERR_03',
}

export interface HealthStatusResult {
  isHealthy: boolean;
  code?: HealthErrorCode;
  message?: string;
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService
  ) {}

  /**
   * Ejecuta verificaciones concurrentes y acotadas en tiempo de Postgres y Redis.
   * Si alguno falla, devuelve un código opaco para no exponer detalles de infraestructura.
   */
  async check(): Promise<HealthStatusResult> {
    const [isDbOk, isRedisOk] = await Promise.all([
      this.checkPostgres(),
      this.checkRedis(),
    ]);

    if (isDbOk && isRedisOk) {
      return { isHealthy: true };
    }

    if (!isDbOk && !isRedisOk) {
      return {
        isHealthy: false,
        code: HealthErrorCode.MULTIPLE_SUBSYSTEMS_DOWN,
        message: 'Múltiples subsistemas críticos no disponibles',
      };
    }

    if (!isDbOk) {
      return {
        isHealthy: false,
        code: HealthErrorCode.DATABASE_DOWN,
        message: 'Subsistema de almacenamiento no disponible',
      };
    }

    return {
      isHealthy: false,
      code: HealthErrorCode.REDIS_DOWN,
      message: 'Subsistema de colas y mensajería no disponible',
    };
  }

  private async checkPostgres(): Promise<boolean> {
    let timerId: NodeJS.Timeout | undefined;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timerId = setTimeout(() => reject(new Error('PostgreSQL timeout tras 2000ms')), 2000);
      });

      await Promise.race([
        this.prisma.$queryRawUnsafe('SELECT 1'),
        timeoutPromise,
      ]);

      return true;
    } catch (error) {
      this.logger.error(
        'Fallo de conectividad en HealthCheck con PostgreSQL',
        error instanceof Error ? error.stack : String(error)
      );
      return false;
    } finally {
      if (timerId) clearTimeout(timerId);
    }
  }

  private createRedisClient(): Redis {
    const baseOptions = {
      connectTimeout: 2000,
      commandTimeout: 2000,
      maxRetriesPerRequest: 0,
      lazyConnect: true,
      enableOfflineQueue: false,
      retryStrategy: () => null,
    };

    const redisUrl = this.configService.get<string>('REDIS_URL')?.trim();
    if (redisUrl) {
      return new Redis(redisUrl, baseOptions);
    }

    return new Redis({
      host: this.configService.get<string>('REDIS_HOST', 'localhost'),
      port: Number(this.configService.get<number>('REDIS_PORT', 6379)),
      password: this.configService.get<string>('REDIS_PASSWORD') || undefined,
      ...baseOptions,
    });
  }

  private async checkRedis(): Promise<boolean> {
    let client: Redis | null = null;
    try {
      client = this.createRedisClient();

      await client.connect();
      const pong = await client.ping();
      await client.quit();

      return pong === 'PONG';
    } catch (error) {
      this.logger.error(
        'Fallo de conectividad en HealthCheck con Redis',
        error instanceof Error ? error.stack : String(error)
      );

      if (client) {
        try {
          client.disconnect();
        } catch {
          // Ignorar cierre forzado
        }
      }
      return false;
    }
  }
}
