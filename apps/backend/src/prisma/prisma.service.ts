import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

export const DEFAULT_DB_CONNECTION_LIMIT = 10;
export const DEFAULT_DB_POOL_TIMEOUT = 15;

export function resolvePositiveInt(rawValue: string | undefined, fallback: number): number {
  if (!rawValue) return fallback;
  const parsed = Number(rawValue.trim());
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback;
  return parsed;
}

export function buildDatabaseUrlWithPoolLimits(
  rawUrl?: string,
  connectionLimitEnv?: string,
  poolTimeoutEnv?: string
): string | undefined {
  if (!rawUrl || !rawUrl.trim()) return undefined;

  try {
    const parsedUrl = new URL(rawUrl);
    if (!parsedUrl.searchParams.has('connection_limit')) {
      const limit = resolvePositiveInt(connectionLimitEnv, DEFAULT_DB_CONNECTION_LIMIT);
      parsedUrl.searchParams.set('connection_limit', String(limit));
    }
    if (!parsedUrl.searchParams.has('pool_timeout')) {
      const timeout = resolvePositiveInt(poolTimeoutEnv, DEFAULT_DB_POOL_TIMEOUT);
      parsedUrl.searchParams.set('pool_timeout', String(timeout));
    }
    return parsedUrl.toString();
  } catch {
    return rawUrl;
  }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const url = buildDatabaseUrlWithPoolLimits(
      process.env.DATABASE_URL,
      process.env.DATABASE_CONNECTION_LIMIT,
      process.env.DATABASE_POOL_TIMEOUT
    );
    super(url ? { datasources: { db: { url } } } : undefined);
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
