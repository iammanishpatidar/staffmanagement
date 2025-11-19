import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  HttpStatus,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Response } from 'express';
import { ResponseHandler, ApiResponse } from '../dto/response.handler.js';

@Injectable()
export class ResponseInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T>> {
    const ctx = context.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const startTime = Date.now();

    return next.handle().pipe(
      map((data) => {
        // If the response is already in our ApiResponse format, return it as is
        if (
          data &&
          typeof data === 'object' &&
          'success' in data &&
          'statusCode' in data
        ) {
          return data;
        }

        // Handle undefined/null responses
        if (data === undefined || data === null) {
          return ResponseHandler.noContent({
            metadata: {
              path: request.url,
              duration: Date.now() - startTime,
            },
          });
        }

        // Handle regular responses
        const statusCode = response.statusCode || HttpStatus.OK;
        return ResponseHandler.success(data, {
          statusCode,
          metadata: {
            path: request.url,
            duration: Date.now() - startTime,
          },
        });
      }),
    );
  }
}
