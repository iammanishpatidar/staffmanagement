import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { ResponseHandler } from '../dto/response.handler.js';
import { QueryFailedError } from 'typeorm';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';

    // Handle different types of exceptions
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const response = exception.getResponse();
      message =
        typeof response === 'string'
          ? response
          : typeof response === 'object' && 'message' in response
            ? Array.isArray(response.message)
              ? response.message[0]
              : response.message
            : exception.message;
    } else if (exception instanceof QueryFailedError) {
      // Handle database errors
      status = HttpStatus.BAD_REQUEST;
      message = this.handleDatabaseError(exception);
    } else if (exception instanceof SyntaxError) {
      // Handle JSON parsing errors
      status = HttpStatus.BAD_REQUEST;
      message = `Invalid JSON format: ${exception.message}`;

      // Log for debugging
      console.error('❌ JSON Parse Error:', exception.message);
      console.error('💡 Common causes:');
      console.error('   - Trailing commas in JSON objects');
      console.error('   - Missing quotes around keys or values');
      console.error('   - Unclosed brackets or braces');
      console.error('📌 Check your request body for syntax errors!');
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    const errorResponse = ResponseHandler.error(message, {
      statusCode: status,
      metadata: {
        path: request.url,
        timestamp: new Date().toISOString(),
      },
    });

    // Add additional error details in development
    if (process.env.NODE_ENV !== 'production' && exception instanceof Error) {
      errorResponse.error!.details = {
        name: exception.name,
        stack: exception.stack,
      };
    }

    response.status(status).json(errorResponse);
  }

  private handleDatabaseError(error: QueryFailedError): string {
    // Handle specific database errors
    const code = (error as any).code;
    const message = (error as any).message;

    // Log the full error for debugging
    console.error('Database Error:', {
      code,
      message,
      query: (error as any).query,
      parameters: (error as any).parameters,
    });

    switch (code) {
      case '23505': // unique violation
        // Extract the constraint name from the error message if possible
        if (message.includes('email')) {
          return 'An account with this email already exists';
        }
        if (message.includes('slug')) {
          return 'An organization with this slug already exists';
        }
        return 'A record with this value already exists';
      case '23503': // foreign key violation
        return 'Referenced record does not exist';
      case '23502': // not null violation
        return 'Required field is missing';
      case '23514': // check constraint violation
        // Provide more context for constraint violations
        if (message.includes('password_hash')) {
          return 'Password validation failed. Password must meet security requirements.';
        }
        if (message.includes('sector')) {
          return 'Sector field must contain at least one valid sector value.';
        }
        if (message.includes('slug')) {
          return 'Organization slug format is invalid.';
        }
        return `Validation error: ${message}`;
      default:
        // In development, return more detailed error
        if (process.env.NODE_ENV !== 'production') {
          return `Database error: ${message || 'Unknown database error'}`;
        }
        return 'Database operation failed';
    }
  }
}
