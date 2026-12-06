import { Global, Logger, Module, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { IReviewDispatchJobPayload } from '@reservas/shared';
import { MailModule } from '../modules/mail/mail.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ReviewDelayedWorker } from './review-delayed.worker';
import {
  IReviewDispatchQueue,
  REVIEW_DISPATCH_QUEUE,
  REVIEW_DISPATCH_QUEUE_TOKEN,
} from './review-queue.constants';

export const DEFAULT_REDIS_PORT = 6379;
export const DEFAULT_REDIS_DB = 0;
export const MAX_REDIS_DB_INDEX = 15;

export function resolveRedisDbIndex(rawDb?: string): number {
  if (rawDb === undefined || rawDb.trim() === '') return DEFAULT_REDIS_DB;
  const parsed = Number(rawDb.trim());
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_REDIS_DB_INDEX) {
    return DEFAULT_REDIS_DB;
  }
  return parsed;
}

export function resolveRedisPort(rawPort?: string): number {
  if (!rawPort || !rawPort.trim()) return DEFAULT_REDIS_PORT;
  const parsed = Number(rawPort.trim());
  if (!Number.isInteger(parsed) || parsed <= 0) return DEFAULT_REDIS_PORT;
  return parsed;
}

export class RedisDelayedReviewQueue implements IReviewDispatchQueue, OnModuleDestroy {
  private readonly logger = new Logger(RedisDelayedReviewQueue.name);
  private readonly redis: Redis | null;

  constructor() {
    const redisUrl = process.env.REDIS_URL?.trim();
    const redisHost = process.env.REDIS_HOST?.trim();
    if (!redisUrl && !redisHost) {
      this.redis = null;
      return;
    }

    const hasExplicitDbEnv =
      process.env.REDIS_DB !== undefined && process.env.REDIS_DB.trim() !== '';
    const dbIndex = resolveRedisDbIndex(process.env.REDIS_DB);

    if (redisUrl) {
      this.redis = new Redis(redisUrl, {
        ...(hasExplicitDbEnv ? { db: dbIndex } : {}),
        lazyConnect: true,
        maxRetriesPerRequest: 1,
      });
      return;
    }

    const redisPassword = process.env.REDIS_PASSWORD?.trim();
    this.redis = new Redis({
      host: redisHost,
      port: resolveRedisPort(process.env.REDIS_PORT),
      db: dbIndex,
      ...(redisPassword ? { password: redisPassword } : {}),
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    });
  }

  async add(
    name: string,
    data: IReviewDispatchJobPayload,
    options?: { delay?: number }
  ): Promise<{ id: string }> {
    const delayMs = options?.delay ?? 0;
    const runAt = Date.now() + delayMs;
    const jobId = `${data.reservationId}:${name}`;

    if (this.redis) {
      try {
        const serialized = JSON.stringify({ id: jobId, name, data, runAt });
        await this.redis.zadd(`${REVIEW_DISPATCH_QUEUE}:delayed`, runAt, serialized);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Error al conectar con Redis';
        this.logger.warn(`Cola ${REVIEW_DISPATCH_QUEUE} en modo degradado: ${message}`);
      }
    }

    this.logger.log(
      `Job diferido '${name}' encolado en '${REVIEW_DISPATCH_QUEUE}' (delay: ${delayMs}ms) para reserva ${data.reservationId}`
    );
    return { id: jobId };
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis && this.redis.status !== 'end') {
      await this.redis.quit().catch(() => undefined);
    }
  }
}

@Global()
@Module({
  imports: [PrismaModule, MailModule],
  providers: [
    ReviewDelayedWorker,
    {
      provide: REVIEW_DISPATCH_QUEUE_TOKEN,
      useClass: RedisDelayedReviewQueue,
    },
  ],
  exports: [REVIEW_DISPATCH_QUEUE_TOKEN, ReviewDelayedWorker],
})
export class ReviewQueueModule {}
