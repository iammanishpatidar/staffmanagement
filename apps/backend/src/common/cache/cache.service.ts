import { Injectable, Logger, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';

/**
 * Advanced Cache Service
 *
 * Production-ready caching service with intelligent TTL management,
 * cache invalidation strategies, and performance monitoring.
 *
 * Features:
 * - Smart TTL based on data type
 * - Cache invalidation patterns
 * - Performance metrics
 * - Error handling and fallbacks
 */
@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  private readonly cacheHits = new Map<string, number>();
  private readonly cacheMisses = new Map<string, number>();

  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  /**
   * Get value from cache with intelligent fallback
   *
   * @param key - Cache key
   * @param fallback - Function to execute if cache miss
   * @param ttl - Time to live in seconds (optional, uses smart defaults)
   * @returns Cached value or fallback result
   */
  async getOrSet<T>(
    key: string,
    fallback: () => Promise<T>,
    ttl?: number,
  ): Promise<T> {
    const startTime = Date.now();

    try {
      // Try to get from cache first
      const cached = await this.cacheManager.get<T>(key);

      if (cached !== undefined && cached !== null) {
        this.recordCacheHit(key);
        this.logger.debug(
          `Cache HIT for key: ${key} (${Date.now() - startTime}ms)`,
        );
        return cached;
      }

      // Cache miss - execute fallback
      this.recordCacheMiss(key);
      this.logger.debug(`Cache MISS for key: ${key}`);

      const result = await fallback();

      // Store in cache with smart TTL
      const cacheTtl = ttl || this.getSmartTTL(key);
      await this.cacheManager.set(key, result, cacheTtl * 1000);

      this.logger.debug(
        `Cached result for key: ${key} with TTL: ${cacheTtl}s (${Date.now() - startTime}ms)`,
      );
      return result;
    } catch (error) {
      this.logger.error(`Cache error for key ${key}:`, error);
      // Fallback to direct execution on cache errors
      return await fallback();
    }
  }

  /**
   * Get value from cache only (no fallback)
   *
   * @param key - Cache key
   * @returns Cached value or undefined
   */
  async get<T>(key: string): Promise<T | undefined> {
    try {
      const result = await this.cacheManager.get<T>(key);
      if (result !== undefined && result !== null) {
        this.recordCacheHit(key);
      } else {
        this.recordCacheMiss(key);
      }
      return result;
    } catch (error) {
      this.logger.error(`Cache get error for key ${key}:`, error);
      return undefined;
    }
  }

  /**
   * Set value in cache with smart TTL
   *
   * @param key - Cache key
   * @param value - Value to cache
   * @param ttl - Time to live in seconds (optional)
   */
  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    try {
      const cacheTtl = ttl || this.getSmartTTL(key);
      await this.cacheManager.set(key, value, cacheTtl * 1000);
      this.logger.debug(`Set cache for key: ${key} with TTL: ${cacheTtl}s`);
    } catch (error) {
      this.logger.error(`Cache set error for key ${key}:`, error);
    }
  }

  /**
   * Delete value from cache
   *
   * @param key - Cache key
   */
  async del(key: string): Promise<void> {
    try {
      await this.cacheManager.del(key);
      this.logger.debug(`Deleted cache key: ${key}`);
    } catch (error) {
      this.logger.error(`Cache delete error for key ${key}:`, error);
    }
  }

  /**
   * Delete multiple keys matching pattern
   *
   * Uses Redis SCAN for efficient pattern-based deletion without blocking.
   * This is production-ready and handles large key sets gracefully.
   *
   * @param pattern - Pattern to match (supports wildcards like user:123:*)
   * @returns Promise<number> - Number of keys deleted
   *
   * @example
   * ```typescript
   * // Delete all user-related cache
   * await cacheService.delPattern('user:123:*');
   *
   * // Delete all JWT caches
   * await cacheService.delPattern('jwt:*');
   * ```
   */
  async delPattern(pattern: string): Promise<number> {
    const startTime = Date.now();
    let deletedCount = 0;

    try {
      // Access the underlying Redis client from cache-manager-ioredis-yet
      const store = this.cacheManager.store as any;
      const redisClient = store.client;

      if (!redisClient) {
        this.logger.warn(
          `Redis client not available for pattern deletion: ${pattern}`,
        );
        return 0;
      }

      this.logger.debug(`Starting pattern deletion for: ${pattern}`);

      // Use SCAN to iterate through keys matching the pattern
      // SCAN is cursor-based and doesn't block Redis
      const stream = redisClient.scanStream({
        match: pattern,
        count: 100, // Process 100 keys per iteration
      });

      const keysToDelete: string[] = [];

      // Collect keys in batches
      for await (const keys of stream) {
        if (keys && keys.length > 0) {
          keysToDelete.push(...keys);

          // Delete in batches of 100 to avoid memory issues
          if (keysToDelete.length >= 100) {
            const batchSize = keysToDelete.length;
            await redisClient.del(...keysToDelete);
            deletedCount += batchSize;
            this.logger.debug(
              `Deleted batch of ${batchSize} keys for pattern: ${pattern}`,
            );
            keysToDelete.length = 0; // Clear array
          }
        }
      }

      // Delete remaining keys
      if (keysToDelete.length > 0) {
        await redisClient.del(...keysToDelete);
        deletedCount += keysToDelete.length;
      }

      const duration = Date.now() - startTime;
      this.logger.log(
        `Pattern deletion completed for "${pattern}": ${deletedCount} keys deleted in ${duration}ms`,
      );

      return deletedCount;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Cache pattern delete error for pattern "${pattern}": ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );
      return deletedCount; // Return partial count on error
    }
  }

  /**
   * Invalidate cache for user-related data
   *
   * @param userId - User ID
   */
  async invalidateUserCache(userId: string): Promise<void> {
    const patterns = [
      `user:${userId}:*`,
      `auth:${userId}:*`,
      `profile:${userId}:*`,
      `organization:*:user:${userId}`,
    ];

    for (const pattern of patterns) {
      await this.delPattern(pattern);
    }

    this.logger.log(`Invalidated user cache for user: ${userId}`);
  }

  /**
   * Invalidate cache for organization-related data
   *
   * @param organizationId - Organization ID
   */
  async invalidateOrganizationCache(organizationId: string): Promise<void> {
    const patterns = [
      `organization:${organizationId}:*`,
      `org:${organizationId}:*`,
      `community:*:org:${organizationId}`,
    ];

    for (const pattern of patterns) {
      await this.delPattern(pattern);
    }

    this.logger.log(
      `Invalidated organization cache for org: ${organizationId}`,
    );
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { hits: number; misses: number; hitRate: number } {
    const totalHits = Array.from(this.cacheHits.values()).reduce(
      (sum, count) => sum + count,
      0,
    );
    const totalMisses = Array.from(this.cacheMisses.values()).reduce(
      (sum, count) => sum + count,
      0,
    );
    const total = totalHits + totalMisses;

    return {
      hits: totalHits,
      misses: totalMisses,
      hitRate: total > 0 ? (totalHits / total) * 100 : 0,
    };
  }

  /**
   * Clear all cache statistics
   */
  clearStats(): void {
    this.cacheHits.clear();
    this.cacheMisses.clear();
  }

  /**
   * Get smart TTL based on key pattern
   *
   * @param key - Cache key
   * @returns TTL in seconds
   */
  private getSmartTTL(key: string): number {
    // JWT validation - short TTL (5 minutes)
    if (key.startsWith('jwt:') || key.startsWith('auth:')) {
      return 300; // 5 minutes
    }

    // User profiles - medium TTL (15 minutes)
    if (key.startsWith('user:') || key.startsWith('profile:')) {
      return 900; // 15 minutes
    }

    // Organizations - longer TTL (30 minutes)
    if (key.startsWith('organization:') || key.startsWith('org:')) {
      return 1800; // 30 minutes
    }

    // Community data - medium TTL (10 minutes)
    if (key.startsWith('community:') || key.startsWith('group:')) {
      return 600; // 10 minutes
    }

    // Invitations - short TTL (5 minutes)
    if (key.startsWith('invitation:')) {
      return 300; // 5 minutes
    }

    // Default TTL
    return 300; // 5 minutes
  }

  /**
   * Record cache hit for statistics
   */
  private recordCacheHit(key: string): void {
    const current = this.cacheHits.get(key) || 0;
    this.cacheHits.set(key, current + 1);
  }

  /**
   * Record cache miss for statistics
   */
  private recordCacheMiss(key: string): void {
    const current = this.cacheMisses.get(key) || 0;
    this.cacheMisses.set(key, current + 1);
  }
}
