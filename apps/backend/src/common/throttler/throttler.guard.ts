import { Injectable, ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerException } from '@nestjs/throttler';
import { Request } from 'express';

/**
 * Custom Throttler Guard
 *
 * Extends the default ThrottlerGuard to:
 * - Use user ID instead of IP for authenticated requests
 * - Provide better error messages
 * - Track both IP and user-based rate limiting
 */
@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  /**
   * Get the tracker key for rate limiting
   *
   * For authenticated users: use user ID
   * For unauthenticated: use IP address
   */
  protected async getTracker(req: Request): Promise<string> {
    // Check if user is authenticated (set by JwtAuthGuard)
    const user = req['user'] as any;

    if (user && user.sub) {
      // Use user ID for authenticated requests
      return `user:${user.sub}`;
    }

    // Fall back to IP address for unauthenticated requests
    return this.getRequestIP(req);
  }

  /**
   * Extract real IP address from request
   * Handles proxies and load balancers
   */
  private getRequestIP(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];

    if (forwarded) {
      const ips =
        typeof forwarded === 'string' ? forwarded.split(',') : forwarded;
      return ips[0].trim();
    }

    return req.ip || req.socket?.remoteAddress || 'unknown';
  }

  /**
   * Custom error message when rate limit is exceeded
   */
  protected async throwThrottlingException(
    context: ExecutionContext,
  ): Promise<void> {
    const request = context.switchToHttp().getRequest<Request>();
    const user = request['user'] as any;

    const message = user
      ? 'Too many requests from your account. Please try again later.'
      : 'Too many requests from your IP. Please try again later.';

    throw new ThrottlerException(message);
  }
}

/**
 * Auth Throttler Guard - Strict rate limiting for authentication endpoints
 */
@Injectable()
export class AuthThrottlerGuard extends CustomThrottlerGuard {
  // Uses 'auth' throttler configuration (20 requests per minute)
}

/**
 * Strict Throttler Guard - Very strict rate limiting for sensitive operations
 */
@Injectable()
export class StrictThrottlerGuard extends CustomThrottlerGuard {
  // Uses 'strict' throttler configuration (10 requests per minute)
}

/**
 * Upload Throttler Guard - Rate limiting for file uploads
 */
@Injectable()
export class UploadThrottlerGuard extends CustomThrottlerGuard {
  // Uses 'upload' throttler configuration (5 uploads per minute)
}
