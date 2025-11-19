import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { ResponseHandler } from '../dto/response.handler.js';
import { QueryFailedError } from 'typeorm';

/**
 * Global Exception Filter
 *
 * Catches all exceptions thrown in the application and formats them consistently.
 *
 * Features:
 * - Handles HTTP exceptions
 * - Handles database errors (TypeORM)
 * - Handles generic errors
 * - Formats error responses consistently
 * - Adds stack traces in development
 * - Logs all errors
 * - Provides user-friendly error messages
 *
 * Error Types Handled:
 * - HttpException (400, 401, 403, 404, etc.)
 * - QueryFailedError (database errors)
 * - ValidationError (input validation)
 * - Generic Error objects
 *
 * @example
 * // Caught exception automatically formatted:
 * {
 *   success: false,
 *   statusCode: 400,
 *   message: "Validation failed",
 *   error: {
 *     code: "VALIDATION_ERROR",
 *     message: "Validation failed",
 *     details: { field: "email", issue: "Invalid format" }
 *   },
 *   metadata: {
 *     path: "/api/v1/admin/users",
 *     timestamp: "2025-10-07T10:00:00Z"
 *   }
 * }
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    const errorDetails: Record<string, unknown> = {};

    // Handle different types of exceptions
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      message =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : typeof exceptionResponse === 'object' && 'message' in exceptionResponse
            ? Array.isArray(exceptionResponse.message)
              ? exceptionResponse.message[0]
              : (exceptionResponse.message as string)
            : exception.message;

      // Extract validation errors
      if (
        typeof exceptionResponse === 'object' &&
        'message' in exceptionResponse &&
        Array.isArray(exceptionResponse.message)
      ) {
        errorDetails.validationErrors = exceptionResponse.message;
      }
    } else if (exception instanceof QueryFailedError) {
      // Handle database errors
      status = HttpStatus.BAD_REQUEST;
      message = this.handleDatabaseError(exception);
      errorDetails.databaseError = true;
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    // Log the error
    this.logger.error(
      `[${request.method}] ${request.url} - ${status} - ${message}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    // Create error response
    const errorResponse = ResponseHandler.error(message, {
      statusCode: status,
      metadata: {
        path: request.url,
      },
    });

    // Add additional error details in development
    if (process.env.NODE_ENV !== 'production' && exception instanceof Error) {
      errorResponse.error!.details = {
        name: exception.name,
        stack: exception.stack,
        ...errorDetails,
      };
    } else if (Object.keys(errorDetails).length > 0) {
      errorResponse.error!.details = errorDetails;
    }

    response.status(status).json(errorResponse);
  }

  /**
   * Handles database-specific errors and provides user-friendly messages
   * @param error - TypeORM QueryFailedError
   * @returns User-friendly error message
   * @private
   */
  private handleDatabaseError(error: QueryFailedError): string {
    const code = (error as any).code;
    const constraint = (error as any).constraint;

    // PostgreSQL error codes
    switch (code) {
      case '23505': // unique_violation
        if (constraint) {
          const field = this.extractFieldFromConstraint(constraint);
          return `A record with this ${field} already exists`;
        }
        return 'A record with this value already exists';

      case '23503': // foreign_key_violation
        return 'Referenced record does not exist';

      case '23502': {
        // not_null_violation
        const column = (error as any).column;
        return column ? `Required field '${column}' is missing` : 'Required field is missing';
      }

      case '23514': // check_violation
        return 'Data validation constraint failed';

      case '22P02': // invalid_text_representation
        return 'Invalid data format';

      case '42P01': // undefined_table
        return 'Database table not found';

      case '42703': // undefined_column
        return 'Database column not found';

      default:
        // Log the actual error for debugging
        this.logger.error(`Unhandled database error code: ${code}`, error);
        return 'Database operation failed';
    }
  }

  /**
   * Extracts field name from PostgreSQL constraint name
   * @param constraint - Constraint name
   * @returns Extracted field name
   * @private
   */
  private extractFieldFromConstraint(constraint: string): string {
    // Try to extract field from constraint names like:
    // "UQ_auth_email" -> "email"
    // "auth_email_unique" -> "email"
    const patterns = [/UQ_\w+_(\w+)/i, /\w+_(\w+)_unique/i, /\w+_(\w+)_key/i];

    for (const pattern of patterns) {
      const match = constraint.match(pattern);
      if (match && match[1]) {
        return match[1];
      }
    }

    return 'value';
  }
}
