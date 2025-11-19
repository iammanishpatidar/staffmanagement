import { Injectable, NestInterceptor, ExecutionContext, CallHandler, HttpStatus, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Response } from 'express';
import { ResponseHandler, ApiResponse } from '../dto/response.handler.js';

/**
 * Response Interceptor
 *
 * Intercepts all responses and formats them consistently using ResponseHandler.
 *
 * Features:
 * - Standardizes all API responses
 * - Adds timing metadata
 * - Handles null/undefined responses
 * - Preserves already-formatted responses
 * - Adds request path to metadata
 * - Performance tracking
 *
 * @example
 * // Original controller response: { users: [...] }
 * // Intercepted response:
 * {
 *   success: true,
 *   statusCode: 200,
 *   message: "Operation successful",
 *   data: { users: [...] },
 *   metadata: {
 *     timestamp: "2025-10-07T10:00:00Z",
 *     path: "/api/v1/admin/users",
 *     duration: 45
 *   }
 * }
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  private readonly logger = new Logger(ResponseInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    const ctx = context.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const startTime = Date.now();

    return next.handle().pipe(
      map((data) => {
        const duration = Date.now() - startTime;

        // If the response is already in our ApiResponse format, return it as is
        if (data && typeof data === 'object' && 'success' in data && 'statusCode' in data) {
          // Add duration if not present
          if (data.metadata && !data.metadata.duration) {
            data.metadata.duration = duration;
          }
          return data;
        }

        // Handle undefined/null responses
        if (data === undefined || data === null) {
          this.logger.debug(`No content response for ${request.url} (${duration}ms)`);
          return ResponseHandler.noContent({
            metadata: {
              path: request.url,
              duration,
            },
          });
        }

        // Handle regular responses
        const statusCode = response.statusCode || HttpStatus.OK;

        this.logger.debug(`Success response for ${request.url} (${duration}ms)`);

        return ResponseHandler.success(data, {
          statusCode,
          metadata: {
            path: request.url,
            duration,
          },
        });
      }),
    );
  }
}
