import { ConfigService } from '@nestjs/config';
import { ThrottlerModuleOptions, ThrottlerStorage } from '@nestjs/throttler';
import { Injectable } from '@nestjs/common';
import { createClient } from 'redis';

/**
 * Custom Redis Storage for Throttler
 * Implements distributed rate limiting using Redis
 */
@Injectable()
export class ThrottlerStorageRedis implements ThrottlerStorage {
  private client: any;

  constructor(client: any) {
    this.client = client;
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<{
    totalHits: number;
    timeToExpire: number;
    isBlocked: boolean;
    timeToBlockExpire: number;
  }> {
    const redisKey = `throttle:${throttlerName}:${key}`;

    try {
      // Increment the counter
      const totalHits = await this.client.incr(redisKey);

      // Set TTL on first request
      if (totalHits === 1) {
        await this.client.expire(redisKey, Math.ceil(ttl / 1000));
      }

      // Get remaining TTL
      const timeToExpire = await this.client.ttl(redisKey);

      // Check if blocked
      const isBlocked = totalHits > limit;

      return {
        totalHits,
        timeToExpire: timeToExpire > 0 ? timeToExpire * 1000 : 0,
        isBlocked,
        timeToBlockExpire: isBlocked ? timeToExpire * 1000 : 0,
      };
    } catch (error) {
      console.error('Redis throttler error:', error);
      // Return safe defaults if Redis fails
      return {
        totalHits: 0,
        timeToExpire: ttl,
        isBlocked: false,
        timeToBlockExpire: 0,
      };
    }
  }
}

/**
 * Throttler (Rate Limiting) Configuration
 *
 * Uses Redis for distributed rate limiting across multiple instances.
 * Different rate limits for different types of requests.
 *
 * @param configService - NestJS ConfigService instance
 * @returns ThrottlerModuleOptions for NestJS ThrottlerModule
 */
export const createThrottlerConfig = async (
  configService: ConfigService,
): Promise<ThrottlerModuleOptions> => {
  // Create Redis client for throttler storage
  const redisUrl = configService.get<string>('REDIS_URL');
  const redisHost = configService.get<string>('REDIS_HOST', 'localhost');
  const redisPort = configService.get<number>('REDIS_PORT', 6379);
  const redisPassword = configService.get<string>('REDIS_PASSWORD');
  const redisDb = configService.get<number>('REDIS_DB', 0);

  let storage: ThrottlerStorage | undefined;

  try {
    const redisClient = redisUrl
      ? createClient({ url: redisUrl })
      : createClient({
          socket: {
            host: redisHost,
            port: redisPort,
          },
          password: redisPassword,
          database: redisDb,
        });

    await redisClient.connect();
    storage = new ThrottlerStorageRedis(redisClient);
    console.log('✅ Throttler Redis storage connected');
  } catch (error) {
    console.warn(
      '⚠️ Throttler Redis connection failed, using in-memory storage:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    // Will fall back to in-memory storage if Redis is not available
  }

  return {
    // Store rate limit data in Redis for distributed systems
    storage,

    // Define multiple throttler tiers
    throttlers: [
      {
        name: 'default',
        ttl: 60000, // 60 seconds
        limit: 100, // 100 requests per minute per IP
      },
      {
        name: 'auth',
        ttl: 60000, // 60 seconds
        limit: 20, // 20 requests per minute for auth endpoints
      },
      {
        name: 'strict',
        ttl: 60000, // 60 seconds
        limit: 10, // 10 requests per minute for sensitive endpoints
      },
      {
        name: 'upload',
        ttl: 60000, // 60 seconds
        limit: 5, // 5 file uploads per minute
      },
    ],

    // Ignore healthcheck and metrics endpoints
    ignoreUserAgents: [/health-check/, /prometheus/],

    // Skip throttling for certain IPs (e.g., internal services)
    skipIf: () => {
      const nodeEnv = configService.get<string>('NODE_ENV');
      // Skip throttling in test environment
      return nodeEnv === 'test';
    },
  };
};
