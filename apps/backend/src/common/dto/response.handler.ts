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
 * Provides static methods to create consistent API responses
 */
export class ResponseHandler {
  /**
   * Creates a success response
   * @param data - Response payload
   * @param options - Response options
   */
  static success<T>(data?: T, options: ResponseOptions = {}): ApiResponse<T> {
    const {
      message = 'Operation successful',
      statusCode = HttpStatus.OK,
      metadata = {},
    } = options;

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
   * @param error - Error object or message
   * @param options - Response options
   */
  static error(
    error: Error | string,
    options: ResponseOptions = {},
  ): ApiResponse<never> {
    const { statusCode = HttpStatus.INTERNAL_SERVER_ERROR, metadata = {} } =
      options;

    const errorResponse: ErrorResponse = {
      code: this.normalizeErrorCode(error),
      message:
        typeof error === 'string'
          ? error
          : error.message || 'An unexpected error occurred',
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
   * @param data - Paginated data
   * @param paginationInfo - Pagination metadata
   * @param options - Additional response options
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
   * Creates a response for no content
   * @param options - Response options
   */
  static noContent(options: ResponseOptions = {}): ApiResponse<never> {
    return this.success(null as never, {
      statusCode: HttpStatus.NO_CONTENT,
      message: 'No content',
      ...options,
    });
  }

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
   */
  private static normalizeErrorCode(error: Error | string): string {
    if (typeof error === 'string') {
      return 'GENERAL_ERROR';
    }

    // Handle specific error types
    if (error.name === 'ValidationError') {
      return 'VALIDATION_ERROR';
    }
    if (error.name === 'UnauthorizedError') {
      return 'UNAUTHORIZED';
    }
    if (error.name === 'ForbiddenError') {
      return 'FORBIDDEN';
    }
    if (error.name === 'NotFoundError') {
      return 'NOT_FOUND';
    }

    return error.name || 'INTERNAL_SERVER_ERROR';
  }
}

/**
 * Type guard to check if a response is an error response
 * @param response - API response to check
 */
export function isErrorResponse<T>(
  response: ApiResponse<T>,
): response is ApiResponse<never> & { error: ErrorResponse } {
  return !response.success && response.error !== undefined;
}

/**
 * Type guard to check if a response is paginated
 * @param response - API response to check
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
