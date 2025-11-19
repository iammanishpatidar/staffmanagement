import {
  Controller,
  Get,
  Patch,
  Delete,
  Headers,
  Query,
  Param,
  Body,
  UnauthorizedException,
  HttpStatus,
  HttpCode,
  Version,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
  ApiBadRequestResponse,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';

import { DeviceService } from './device.service.js';
import {
  GetDevicesQueryDto,
  GetDevicesResponseDto,
  UpdateDeviceTrustDto,
  DeviceResponseDto,
} from './device.dto.js';
import { ResponseHandler } from '../../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../../common/dto/response.handler.js';

/**
 * DeviceController
 *
 * Handles HTTP requests for device management endpoints.
 * Provides functionality to:
 * - List all devices linked to the authenticated user
 * - Filter, sort, and paginate device lists
 *
 * All endpoints require JWT authentication via Bearer token
 */
@ApiTags('Devices')
@ApiBearerAuth('JWT-auth')
@Controller('devices')
export class DeviceController {
  constructor(
    private readonly deviceService: DeviceService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * GET /devices
   *
   * List all devices linked to the current authenticated account.
   * Supports pagination, filtering by device type, OS, trust status,
   * and searching by device label.
   *
   * @param query - Query parameters for pagination, filtering, and sorting
   * @param authHeader - JWT Bearer token from Authorization header
   * @returns Paginated list of devices with metadata
   */
  @Get()
  @Version('1')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @ApiOperation({
    summary: 'List all devices linked to current account',
    description:
      'Retrieve a paginated list of all devices associated with the authenticated user. ' +
      'Supports filtering by device type, OS, trust status, and searching by device label. ' +
      'Results can be sorted by various fields including last active time, registration date, etc.',
  })
  @ApiOkResponse({
    description: 'Devices retrieved successfully',
    type: GetDevicesResponseDto,
    schema: {
      example: {
        success: true,
        data: {
          data: [
            {
              id: '123e4567-e89b-12d3-a456-426614174000',
              userAgent:
                'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X) AppleWebKit/605.1.15',
              ipAddress: '192.168.1.100',
              deviceType: 'mobile',
              os: 'iOS 14.7.1',
              appVersion: '1.0.0',
              deviceLabel: 'My iPhone 12',
              isTrusted: true,
              registeredAt: '2025-09-15T10:30:00Z',
              lastActive: '2025-10-01T15:45:00Z',
              isCurrentDevice: true,
            },
            {
              id: '987fcdeb-51a2-43d7-b892-123456789abc',
              userAgent:
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
              ipAddress: '192.168.1.105',
              deviceType: 'desktop',
              os: 'macOS 11.6',
              appVersion: '1.0.0',
              deviceLabel: 'MacBook Pro',
              isTrusted: true,
              registeredAt: '2025-09-10T08:20:00Z',
              lastActive: '2025-09-30T22:10:00Z',
              isCurrentDevice: false,
            },
          ],
          meta: {
            currentPage: 1,
            perPage: 10,
            totalItems: 2,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        },
        statusCode: 200,
        message: 'Devices retrieved successfully',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid Authorization header',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authorization header missing',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'No devices found for this account',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message: 'No devices found for this account',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid query parameters',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Validation failed',
        errors: [
          {
            field: 'page',
            message: 'page must be a positive integer',
          },
        ],
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number (1-indexed)',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of items per page (1-100)',
    example: 10,
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['registeredAt', 'lastActive', 'deviceType', 'os', 'isTrusted'],
    description: 'Field to sort by',
    example: 'lastActive',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['ASC', 'DESC'],
    description: 'Sort order',
    example: 'DESC',
  })
  @ApiQuery({
    name: 'deviceType',
    required: false,
    type: String,
    description: 'Filter by device type',
    example: 'mobile',
  })
  @ApiQuery({
    name: 'os',
    required: false,
    type: String,
    description: 'Filter by operating system',
    example: 'iOS',
  })
  @ApiQuery({
    name: 'isTrusted',
    required: false,
    type: Boolean,
    description: 'Filter by trusted status',
    example: true,
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search by device label',
    example: 'iPhone',
  })
  async getDevices(
    @Query() query: GetDevicesQueryDto,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<GetDevicesResponseDto>> {
    // Validate Authorization header
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization header missing');
    }

    // Extract and verify JWT token
    const token = authHeader.slice('Bearer '.length).trim();
    let userId: string;
    let deviceId: string | undefined;

    try {
      const decoded = this.jwtService.verify(token);
      userId = decoded?.sub;
      deviceId = decoded?.deviceId; // Optional: track current device
    } catch (error) {
      console.log(error);
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (!userId) {
      throw new UnauthorizedException('Invalid token payload');
    }

    // Fetch devices from service
    const result = await this.deviceService.getDevices(userId, query, deviceId);

    // Return formatted response
    return ResponseHandler.success(result, {
      statusCode: HttpStatus.OK,
      message: 'Devices retrieved successfully',
    });
  }

  /**
   * PATCH /devices/:deviceId/trust
   *
   * Update the trust status of a specific device.
   * Trusted devices may have additional privileges like skipping 2FA,
   * extended session duration, or other security benefits.
   *
   * @param deviceId - The device ID to update
   * @param updateDto - Trust status update DTO
   * @param authHeader - JWT Bearer token from Authorization header
   * @returns Updated device information
   */
  @Patch(':deviceId/trust')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @ApiOperation({
    summary: 'Mark device as trusted or untrusted',
    description:
      'Update the trust status of a specific device. Trusted devices may have additional ' +
      'security privileges such as skipping 2FA on subsequent logins, extended session duration, ' +
      'or other security benefits defined by your application logic.',
  })
  @ApiParam({
    name: 'deviceId',
    description: 'UUID of the device to update',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiOkResponse({
    description: 'Device trust status updated successfully',
    type: DeviceResponseDto,
    schema: {
      example: {
        success: true,
        data: {
          id: '123e4567-e89b-12d3-a456-426614174000',
          userAgent:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X) AppleWebKit/605.1.15',
          ipAddress: '192.168.1.100',
          deviceType: 'mobile',
          os: 'iOS 14.7.1',
          appVersion: '1.0.0',
          deviceLabel: 'My iPhone 12',
          isTrusted: true,
          registeredAt: '2025-09-15T10:30:00Z',
          lastActive: '2025-10-01T15:45:00Z',
          isCurrentDevice: true,
        },
        statusCode: 200,
        message: 'Device trust status updated successfully',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid Authorization header',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authorization header missing',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Device not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message: 'Device not found',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid request body',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Validation failed',
        errors: [
          {
            field: 'isTrusted',
            message: 'isTrusted must be a boolean value',
          },
        ],
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  async updateDeviceTrust(
    @Param('deviceId') deviceId: string,
    @Body() updateDto: UpdateDeviceTrustDto,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<DeviceResponseDto>> {
    // Validate Authorization header
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization header missing');
    }

    // Extract and verify JWT token
    const token = authHeader.slice('Bearer '.length).trim();
    let userId: string;

    try {
      const decoded = this.jwtService.verify(token);
      userId = decoded?.sub;
    } catch (error) {
      console.log(error);
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (!userId) {
      throw new UnauthorizedException('Invalid token payload');
    }

    // Update device trust status
    const result = await this.deviceService.updateDeviceTrust(
      userId,
      deviceId,
      updateDto,
    );

    // Return formatted response
    return ResponseHandler.success(result, {
      statusCode: HttpStatus.OK,
      message: 'Device trust status updated successfully',
    });
  }

  /**
   * DELETE /devices/:deviceId
   *
   * Remove a device and revoke all associated active sessions.
   * This is useful for removing lost devices, cleaning up old devices,
   * or responding to security concerns.
   *
   * Note: Users cannot delete their current device. They must use
   * a different device to remove their current one.
   *
   * @param deviceId - The device ID to delete
   * @param authHeader - JWT Bearer token from Authorization header
   * @returns Deletion confirmation with number of sessions revoked
   */
  @Delete(':deviceId')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remove device and revoke related sessions',
    description:
      'Delete a specific device and automatically revoke all active sessions associated with it. ' +
      'This is useful for security purposes such as removing lost or stolen devices, cleaning up ' +
      'old devices, or responding to suspicious activity. Note: Users cannot delete the device ' +
      'they are currently using - they must use a different device to remove their current one.',
  })
  @ApiParam({
    name: 'deviceId',
    description: 'UUID of the device to delete',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiOkResponse({
    description: 'Device deleted successfully',
    schema: {
      example: {
        success: true,
        data: {
          message: 'Device deleted successfully. 2 session(s) revoked.',
          revokedSessions: 2,
        },
        statusCode: 200,
        message: 'Device deleted successfully',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid Authorization header',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authorization header missing',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Device not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message: 'Device not found',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Cannot delete current device',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message:
          'Cannot delete the device you are currently using. Please use a different device to remove this one.',
        timestamp: '2025-10-01T16:00:00Z',
      },
    },
  })
  async deleteDevice(
    @Param('deviceId') deviceId: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<{ message: string; revokedSessions: number }>> {
    // Validate Authorization header
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization header missing');
    }

    // Extract and verify JWT token
    const token = authHeader.slice('Bearer '.length).trim();
    let userId: string;
    let currentDeviceId: string | undefined;

    try {
      const decoded = this.jwtService.verify(token);
      userId = decoded?.sub;
      currentDeviceId = decoded?.deviceId; // Track current device to prevent self-deletion
    } catch (error) {
      console.log(error);
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (!userId) {
      throw new UnauthorizedException('Invalid token payload');
    }

    // Delete device and revoke sessions
    const result = await this.deviceService.deleteDevice(
      userId,
      deviceId,
      currentDeviceId,
    );

    // Return formatted response
    return ResponseHandler.success(result, {
      statusCode: HttpStatus.OK,
      message: 'Device deleted successfully',
    });
  }
}
