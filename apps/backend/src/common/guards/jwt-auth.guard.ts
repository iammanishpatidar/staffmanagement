import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { CacheService } from '../cache/cache.service.js';

/**
 * JWT Authentication Guard
 *
 * Validates JWT tokens and attaches user payload to request object.
 * Production-ready implementation with comprehensive error handling.
 *
 * @example
 * ```typescript
 * @UseGuards(JwtAuthGuard)
 * @Get('profile')
 * getProfile(@CurrentUser() user: JwtPayload) {
 *   return user;
 * }
 * ```
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly cacheService: CacheService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      this.logger.warn('Authentication failed: No token provided');
      throw new UnauthorizedException('Authentication token is required');
    }

    try {
      // Create cache key for this token
      const cacheKey = `jwt:${this.hashToken(token)}`;

      // Try to get cached validation result first
      const cachedPayload = await this.cacheService.get<any>(cacheKey);

      if (cachedPayload) {
        // Cache hit - use cached payload
        request['user'] = cachedPayload;
        this.logger.debug(
          `JWT validation cache HIT for user: ${cachedPayload.sub}`,
        );
        return true;
      }

      // Cache miss - validate token
      const payload = await this.jwtService.verifyAsync(token);

      // Cache the validated payload for 5 minutes
      await this.cacheService.set(cacheKey, payload, 300); // 5 minutes TTL

      // Attach user payload to request object
      request['user'] = payload;

      this.logger.debug(
        `JWT validation cache MISS - validated and cached for user: ${payload.sub}`,
      );
      return true;
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(`Authentication failed: ${errorMessage}`);

      if (error instanceof Error) {
        if (error.name === 'TokenExpiredError') {
          throw new UnauthorizedException('Token has expired');
        }

        if (error.name === 'JsonWebTokenError') {
          throw new UnauthorizedException('Invalid token');
        }
      }

      throw new UnauthorizedException('Authentication failed');
    }
  }

  /**
   * Extract JWT token from Authorization header
   */
  private extractTokenFromHeader(request: Request): string | undefined {
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      return undefined;
    }

    const [type, token] = authHeader.split(' ');

    return type === 'Bearer' ? token : undefined;
  }

  /**
   * Create a hash of the token for cache key
   * Uses a simple hash to avoid storing full tokens in cache
   */
  private hashToken(token: string): string {
    // Simple hash function for cache key
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      const char = token.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }
}
