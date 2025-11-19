import {
  Controller,
  Get,
  Delete,
  Query,
  Param,
  Headers,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
  ForbiddenException,
  Version,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';

import { TokenService } from './token.service.js';
import {
  GetRefreshTokensQueryDto,
  RefreshTokensListResponseDto,
  RefreshTokenDebugDto,
  TokenFamilyStatsDto,
  RevokeTokensQueryDto,
  TokenRevocationResponseDto,
} from './token.dto.js';
import { ResponseHandler } from '../../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../../common/dto/response.handler.js';
import { UserRole } from '@acme/database';

@ApiTags('Tokens (Admin/Debug)')
@ApiBearerAuth('JWT-auth')
@Controller('tokens')
export class TokenController {
  constructor(
    private readonly tokenService: TokenService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Verify admin role from JWT token
   * @private
   */
  private async verifyAdminAccess(authHeader?: string): Promise<void> {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization header missing');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    let decoded: any;

    try {
      decoded = this.jwtService.verify(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    const userRole = decoded?.role;

    if (userRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Access denied: Admin privileges required');
    }
  }

  @Get('refresh')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List and inspect refresh tokens (Admin/Dev only)',
    description:
      'Debug endpoint to inspect active refresh token chains with filtering and pagination. Requires admin role.',
  })
  @ApiOkResponse({
    description: 'Refresh tokens retrieved successfully',
    type: RefreshTokensListResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authorization token',
  })
  @ApiForbiddenResponse({
    description: 'Insufficient permissions - admin role required',
  })
  async getRefreshTokens(
    @Query() query: GetRefreshTokensQueryDto,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<RefreshTokensListResponseDto>> {
    // Verify admin access
    await this.verifyAdminAccess(authHeader);

    const result = await this.tokenService.getRefreshTokens(query);
    return ResponseHandler.success(result, {
      statusCode: HttpStatus.OK,
      message: result.message,
    });
  }

  @Get('refresh/stats')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get global token statistics (Admin/Dev only)',
    description:
      'Retrieve overview statistics of all refresh tokens in the system',
  })
  @ApiOkResponse({
    description: 'Token statistics retrieved successfully',
    schema: {
      example: {
        success: true,
        data: {
          totalTokens: 1543,
          activeTokens: 245,
          consumedTokens: 1120,
          invalidatedTokens: 178,
          tokensWithReuse: 12,
          uniqueFamilies: 398,
          uniqueSessions: 421,
        },
        message: 'Global token statistics retrieved',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authorization token',
  })
  @ApiForbiddenResponse({
    description: 'Insufficient permissions - admin role required',
  })
  async getGlobalStats(@Headers('authorization') authHeader?: string): Promise<
    CustomApiResponse<{
      totalTokens: number;
      activeTokens: number;
      consumedTokens: number;
      invalidatedTokens: number;
      tokensWithReuse: number;
      uniqueFamilies: number;
      uniqueSessions: number;
    }>
  > {
    await this.verifyAdminAccess(authHeader);

    const stats = await this.tokenService.getGlobalStats();
    return ResponseHandler.success(stats, {
      statusCode: HttpStatus.OK,
      message: 'Global token statistics retrieved',
    });
  }

  @Get('refresh/family/:familyId')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get token family (rotation chain) details (Admin/Dev only)',
    description:
      'Retrieve all tokens in a specific rotation chain with statistics',
  })
  @ApiOkResponse({
    description: 'Token chain retrieved successfully',
    schema: {
      example: {
        success: true,
        data: {
          tokens: [
            {
              id: 'uuid-1',
              familyId: 'family-uuid',
              sessionId: 'session-uuid',
              authId: 'auth-uuid',
              tokenHashPrefix: 'a1b2c3d4e5f6g7h8...',
              issuedAt: '2024-01-15T10:30:00.000Z',
              expiresAt: '2024-01-22T10:30:00.000Z',
              consumedAt: null,
              replacedById: null,
              invalidatedAt: null,
              detectedReuse: false,
              current: true,
              isExpired: false,
              status: 'active',
            },
          ],
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authorization token',
  })
  @ApiForbiddenResponse({
    description: 'Insufficient permissions - admin role required',
  })
  @ApiNotFoundResponse({
    description: 'Token family not found',
  })
  async getTokenChain(
    @Param('familyId') familyId: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<RefreshTokenDebugDto[]>> {
    await this.verifyAdminAccess(authHeader);

    const chain = await this.tokenService.getTokenChain(familyId);
    return ResponseHandler.success(chain, {
      statusCode: HttpStatus.OK,
      message: `Retrieved ${chain.length} token(s) in chain`,
    });
  }

  @Get('refresh/family/:familyId/stats')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get token family statistics (Admin/Dev only)',
    description: 'Get aggregated statistics for a specific token family/chain',
  })
  @ApiOkResponse({
    description: 'Token family statistics retrieved successfully',
    type: TokenFamilyStatsDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authorization token',
  })
  @ApiForbiddenResponse({
    description: 'Insufficient permissions - admin role required',
  })
  @ApiNotFoundResponse({
    description: 'Token family not found',
  })
  async getTokenFamilyStats(
    @Param('familyId') familyId: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<TokenFamilyStatsDto>> {
    await this.verifyAdminAccess(authHeader);

    const stats = await this.tokenService.getTokenFamilyStats(familyId);
    return ResponseHandler.success(stats, {
      statusCode: HttpStatus.OK,
      message: 'Token family statistics retrieved',
    });
  }

  @Get('refresh/:tokenId')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get specific token details by ID (Admin/Dev only)',
    description: 'Retrieve detailed information about a specific refresh token',
  })
  @ApiOkResponse({
    description: 'Token details retrieved successfully',
    type: RefreshTokenDebugDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authorization token',
  })
  @ApiForbiddenResponse({
    description: 'Insufficient permissions - admin role required',
  })
  @ApiNotFoundResponse({
    description: 'Token not found',
  })
  async getTokenById(
    @Param('tokenId') tokenId: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<RefreshTokenDebugDto>> {
    await this.verifyAdminAccess(authHeader);

    const token = await this.tokenService.getTokenById(tokenId);
    return ResponseHandler.success(token, {
      statusCode: HttpStatus.OK,
      message: 'Token details retrieved',
    });
  }

  @Delete(':tokenId')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Revoke a specific refresh token (Admin/Dev only)',
    description:
      'Revokes a specific refresh token and all its descendants in the rotation chain',
  })
  @ApiOkResponse({
    description: 'Token(s) revoked successfully',
    type: TokenRevocationResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authorization token',
  })
  @ApiForbiddenResponse({
    description: 'Insufficient permissions - admin role required',
  })
  @ApiNotFoundResponse({
    description: 'Token not found',
  })
  async revokeToken(
    @Param('tokenId') tokenId: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<TokenRevocationResponseDto>> {
    await this.verifyAdminAccess(authHeader);

    const result = await this.tokenService.revokeToken(tokenId);
    return ResponseHandler.success(result, {
      statusCode: HttpStatus.OK,
      message: result.message,
    });
  }

  @Delete()
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Bulk revoke refresh tokens (Admin/Dev only)',
    description:
      'Revoke multiple refresh tokens based on filters (user, session, or family)',
  })
  @ApiOkResponse({
    description: 'Token(s) revoked successfully',
    type: TokenRevocationResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authorization token',
  })
  @ApiForbiddenResponse({
    description: 'Insufficient permissions - admin role required',
  })
  async revokeTokens(
    @Query() query: RevokeTokensQueryDto,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<TokenRevocationResponseDto>> {
    await this.verifyAdminAccess(authHeader);

    const result = await this.tokenService.revokeTokens(query);
    return ResponseHandler.success(result, {
      statusCode: HttpStatus.OK,
      message: result.message,
    });
  }
}
