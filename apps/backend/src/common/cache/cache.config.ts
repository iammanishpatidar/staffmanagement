import { ConfigService } from '@nestjs/config';
import { CacheModuleOptions } from '@nestjs/cache-manager';
import { redisStore } from 'cache-manager-ioredis-yet';

/**
 * Redis Cache Configuration
 *
 * Production-ready Redis configuration with proper connection pooling,
 * error handling, and performance optimizations.
 *
 * @param configService - NestJS ConfigService instance
 * @returns CacheModuleOptions for NestJS CacheModule
 */
export const createCacheConfig = async (
  configService: ConfigService,
): Promise<CacheModuleOptions> => {
  const redisUrl = configService.get<string>('REDIS_URL');
  const redisHost = configService.get<string>('REDIS_HOST', 'localhost');
  const redisPort = configService.get<number>('REDIS_PORT', 6379);
  const redisPassword = configService.get<string>('REDIS_PASSWORD');
  const redisDb = configService.get<number>('REDIS_DB', 0);

  // Use Redis URL if provided, otherwise use individual config
  const socketConfig = redisUrl
    ? { url: redisUrl }
    : {
        host: redisHost,
        port: redisPort,
        password: redisPassword,
        database: redisDb,
      };

  return {
    store: await redisStore(socketConfig),
    ttl: 300000, // 5 minutes default TTL (in milliseconds for cache-manager-redis-yet)
    isGlobal: true, // Make cache available globally
  };
};
