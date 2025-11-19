import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ResponseHandler } from './common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from './common/dto/response.handler.js';

@ApiTags('SuperAdmin')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Welcome endpoint' })
  @ApiResponse({ status: 200, description: 'Service is running' })
  hello(): CustomApiResponse {
    const data = this.appService.getHello();
    return ResponseHandler.success(data, {
      message: 'Welcome to SuperAdmin API',
    });
  }

  @Get('health')
  @ApiOperation({ summary: 'Health check endpoint' })
  @ApiResponse({ status: 200, description: 'Service is healthy' })
  health(): CustomApiResponse {
    const healthData = {
      status: 'ok',
      service: 'superadmin-api',
      version: '1.0.0',
      uptime: process.uptime(),
    };

    return ResponseHandler.success(healthData, {
      message: 'Service is healthy',
    });
  }
}
