import { HttpStatus } from '@nestjs/common';

/**
 * Standard API response interface
 * @template T - Type of the data payload
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  statusCode: number;
  message: string;
  data?: T;
  error?: ErrorResponse;
  metadata?: ResponseMetadata;
}

/**
 * Error response structure
 */
export interface ErrorResponse {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  stack?: string;
}

/**
 * Metadata for paginated responses
 */
export interface PaginationMetadata {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/**
 * Generic response metadata
 */
export interface ResponseMetadata extends Partial<PaginationMetadata> {
  timestamp: string;
  path?: string;
  duration?: number;
  [key: string]: unknown;
}

/**
 * Options for response handler
 */
export interface ResponseOptions {
  message?: string;
  statusCode?: number;
  metadata?: Omit<ResponseMetadata, 'timestamp'>;
}

/**
 * Response Handler Class
 *
 * Provides static methods to create consistent API responses across the SuperAdmin API.
 * Ensures all responses follow the same structure for consistency with the main backend.
 *
 * @example
 * // Success response
 * return ResponseHandler.success(data, { message: 'Users retrieved successfully' });
 *
 * @example
 * // Error response
 * throw ResponseHandler.error('User not found', { statusCode: 404 });
 *
 * @example
 * // Paginated response
 * return ResponseHandler.paginated(users, { total: 100, page: 1, limit: 20, totalPages: 5 });
 */
export class ResponseHandler {
  /**
   * Creates a success response
   * @param data - Response payload
   * @param options - Response options (message, statusCode, metadata)
   * @returns Formatted success response
   */
  static success<T>(data?: T, options: ResponseOptions = {}): ApiResponse<T> {
    const { message = 'Operation successful', statusCode = HttpStatus.OK, metadata = {} } = options;

    return {
      success: true,
      statusCode,
      message,
      data,
      metadata: {
        ...metadata,
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Creates an error response
   * @param error - Error object or message string
   * @param options - Response options (statusCode, metadata)
   * @returns Formatted error response
   */
  static error(error: Error | string, options: ResponseOptions = {}): ApiResponse<never> {
    const { statusCode = HttpStatus.INTERNAL_SERVER_ERROR, metadata = {} } = options;

    const errorResponse: ErrorResponse = {
      code: this.normalizeErrorCode(error),
      message: typeof error === 'string' ? error : error.message || 'An unexpected error occurred',
    };

    // Add stack trace in development environment
    if (process.env.NODE_ENV !== 'production' && error instanceof Error) {
      errorResponse.stack = error.stack;
    }

    return {
      success: false,
      statusCode,
      message: errorResponse.message,
      error: errorResponse,
      metadata: {
        ...metadata,
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Creates a paginated response
   * @param data - Array of paginated items
   * @param paginationInfo - Pagination metadata (total, page, limit, totalPages)
   * @param options - Additional response options
   * @returns Formatted paginated response
   */
  static paginated<T>(
    data: T[],
    paginationInfo: Omit<PaginationMetadata, 'hasNextPage' | 'hasPrevPage'>,
    options: ResponseOptions = {},
  ): ApiResponse<T[]> {
    const { total, page, limit, totalPages } = paginationInfo;

    const paginationMetadata: PaginationMetadata = {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };

    return this.success(data, {
      ...options,
      metadata: {
        ...options.metadata,
        ...paginationMetadata,
      },
    });
  }

  /**
   * Creates a response for no content (204)
   * @param options - Response options
   * @returns Formatted no content response
   */
  static noContent(options: ResponseOptions = {}): ApiResponse<never> {
    return this.success(null as never, {
      statusCode: HttpStatus.NO_CONTENT,
      message: 'No content',
      ...options,
    });
  }

  /**
   * Creates a created response (201)
   * @param data - Created resource data
   * @param options - Response options
   * @returns Formatted created response
   */
  static created<T>(data: T, options: ResponseOptions = {}): ApiResponse<T> {
    return this.success(data, {
      statusCode: HttpStatus.CREATED,
      message: 'Resource created successfully',
      ...options,
    });
  }

  /**
   * Creates a redirect response (302)
   * @param url - Redirect URL
   * @returns Redirect response with headers
   */
  static redirect(url: string) {
    return {
      statusCode: HttpStatus.FOUND,
      headers: {
        Location: url,
      },
    };
  }

  /**
   * Normalizes error codes for consistency
   * @param error - Error object or message
   * @returns Normalized error code string
   * @private
   */
  private static normalizeErrorCode(error: Error | string): string {
    if (typeof error === 'string') {
      return 'GENERAL_ERROR';
    }

    // Handle specific error types
    const errorMap: Record<string, string> = {
      ValidationError: 'VALIDATION_ERROR',
      UnauthorizedError: 'UNAUTHORIZED',
      ForbiddenError: 'FORBIDDEN',
      NotFoundError: 'NOT_FOUND',
      ConflictError: 'CONFLICT',
      BadRequestError: 'BAD_REQUEST',
      QueryFailedError: 'DATABASE_ERROR',
    };

    return errorMap[error.name] || error.name || 'INTERNAL_SERVER_ERROR';
  }
}

/**
 * Type guard to check if a response is an error response
 * @param response - API response to check
 * @returns True if response is an error
 */
export function isErrorResponse<T>(
  response: ApiResponse<T>,
): response is ApiResponse<never> & { error: ErrorResponse } {
  return !response.success && response.error !== undefined;
}

/**
 * Type guard to check if a response is paginated
 * @param response - API response to check
 * @returns True if response includes pagination metadata
 */
export function isPaginatedResponse<T>(
  response: ApiResponse<T[]>,
): response is ApiResponse<T[]> & { metadata: PaginationMetadata } {
  return (
    Array.isArray(response.data) &&
    response.metadata !== undefined &&
    'total' in response.metadata &&
    'page' in response.metadata
  );
}
