import {
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  UnauthorizedException,
  Version,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';

import { SessionService } from './session.service.js';
import { SessionsListResponseDto } from './session.dto.js';
import { ResponseHandler } from '../../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../../common/dto/response.handler.js';

@ApiTags('Sessions')
@ApiBearerAuth('JWT-auth')
@Controller('sessions')
export class SessionController {
  constructor(
    private readonly sessionService: SessionService,
    private readonly jwtService: JwtService,
  ) {}

  @Get()
  @Version('1')
  @ApiOperation({ summary: 'List active sessions for the current user' })
  @ApiOkResponse({
    description: 'Active sessions retrieved',
    type: SessionsListResponseDto,
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid token' })
  @ApiNotFoundResponse({ description: 'No active sessions found' })
  async getUserSessions(
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<SessionsListResponseDto>> {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization header missing');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    let userId: string | undefined;
    try {
      const decoded = this.jwtService.verify(token);
      userId = decoded?.sub;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }

    if (!userId) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const result = await this.sessionService.getUserSessions(userId);
    return ResponseHandler.success(result, {
      statusCode: HttpStatus.OK,
      message: result.message,
    });
  }

  @Delete('all')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke all active sessions (global logout)' })
  @ApiOkResponse({
    schema: {
      example: {
        success: true,
        data: {
          message: 'All sessions revoked successfully',
          revokedCount: 3,
        },
      },
    },
    description: 'All sessions revoked successfully',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid Authorization header',
  })
  async revokeAllSessions(
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<{ message: string; revokedCount: number }>> {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization header missing');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    let userId: string;
    try {
      const decoded = this.jwtService.verify(token);
      userId = decoded?.sub;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }

    if (!userId) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const result = await this.sessionService.revokeAllSessions(userId);
    return ResponseHandler.success(result, {
      statusCode: HttpStatus.OK,
      message: result.message,
    });
  }

  @Delete(':sessionId')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke a specific session' })
  @ApiOkResponse({
    schema: { example: { message: 'Session revoked successfully' } },
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid Authorization header',
  })
  @ApiNotFoundResponse({ description: 'Session not found' })
  async revokeSession(
    @Param('sessionId') sessionId: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<{ message: string }>> {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization header missing');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    let sub: string;
    try {
      const decoded = this.jwtService.verify(token);
      sub = decoded?.sub;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }

    const result = await this.sessionService.revokeSession(sub, sessionId);
    return ResponseHandler.success(result);
  }
}
