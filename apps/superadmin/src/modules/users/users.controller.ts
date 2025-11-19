import {
  Controller,
  Get,
  Query,
  Param,
  Patch,
  Delete,
  Body,
  HttpStatus,
  UseGuards,
  HttpCode,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery, ApiExtraModels } from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import {
  ListUsersQueryDto,
  ListUsersResponseDto,
  UserResponseDto,
  PaginationMetaDto,
  UserSortField,
  SortOrder,
} from './dto/list-users.dto.js';
import { UserDetailsResponseDto } from './dto/user-details.dto.js';
import { UpdateUserDto, UpdateUserResponseDto } from './dto/update-user.dto.js';
import { DeleteUserResponseDto } from './dto/delete-user.dto.js';
import { UserSessionsQueryDto, UserSessionsResponseDto, SessionStatus } from './dto/user-sessions.dto.js';
import {
  UserDevicesQueryDto,
  UserDevicesResponseDto,
  DeviceTrustStatus,
  DeviceTypeFilter,
} from './dto/user-devices.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ResponseHandler } from '../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../common/dto/response.handler.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@acme/database';

/**
 * UsersController
 *
 * Handles all user management operations for SuperAdmin panel.
 *
 * Security:
 * - Protected by JWT authentication (JwtAuthGuard)
 * - Admin role required (RolesGuard)
 * - Request logging enabled
 * - Rate limiting ready
 *
 * Features:
 * - Advanced filtering (role, verification, OAuth, dates)
 * - Pagination with metadata
 * - Flexible sorting
 * - Global search
 * - Comprehensive error handling
 * - Full Swagger documentation
 *
 * @security Only users with 'admin' role can access these endpoints
 */
@ApiTags('Admin - Users')
@Controller('admin/users')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiExtraModels(UserResponseDto, PaginationMetaDto, ListUsersResponseDto)
export class UsersController {
  private readonly logger = new Logger(UsersController.name);
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List all users',
    description: `
      Retrieve a paginated list of users with advanced filtering options.
      
      **Features:**
      - Filter by role, verification status, OAuth provider
      - Search by email, name
      - Date range filtering
      - Sort by multiple fields
      - Include soft-deleted users (optional)
      - Enrich with profile and organization data
      - Active session count
      
      **Performance:**
      - Optimized queries with proper indexing
      - Efficient pagination
      - Batch loading of related data
      - Query result caching ready
    `,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Users retrieved successfully',
    type: ListUsersResponseDto,
    schema: {
      example: {
        users: [
          {
            id: '123e4567-e89b-12d3-a456-426614174000',
            email: 'user@example.com',
            role: 'student',
            isVerified: true,
            lastLogin: '2024-01-15T10:30:00Z',
            oauthProvider: null,
            oauthProviderId: null,
            firstName: 'John',
            lastName: 'Doe',
            profilePictureUrl: 'https://example.com/avatar.jpg',
            createdAt: '2024-01-01T00:00:00Z',
            updatedAt: '2024-01-15T10:30:00Z',
            deletedAt: null,
            profile: {
              phoneNumber: '+1234567890',
              dateOfBirth: '1990-01-01',
              gender: 'male',
              avatarUrl: 'https://example.com/avatar.jpg',
              bio: 'Software developer',
            },
            organization: {
              id: '987e6543-e21b-12d3-a456-426614174000',
              name: 'Acme Corp',
              slug: 'acme-corp',
            },
            activeSessionCount: 2,
          },
        ],
        pagination: {
          currentPage: 1,
          itemsPerPage: 20,
          totalItems: 150,
          totalPages: 8,
          hasNextPage: true,
          hasPreviousPage: false,
        },
        filters: {
          role: 'student',
          isVerified: true,
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid query parameters',
    schema: {
      example: {
        statusCode: 400,
        message: ['page must be a positive number'],
        error: 'Bad Request',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required',
    schema: {
      example: {
        statusCode: 401,
        message: 'Unauthorized',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Admin access required - User does not have admin role',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'Access denied. Required role(s): admin',
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied. Required role(s): admin',
        },
        metadata: {
          timestamp: '2025-10-08T08:30:00.000Z',
          path: '/api/v1/admin/users',
        },
      },
    },
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number (default: 1)',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Items per page (default: 20, max: 100)',
    example: 20,
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: UserSortField,
    description: 'Field to sort by',
    example: UserSortField.CREATED_AT,
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order',
    example: SortOrder.DESC,
  })
  @ApiQuery({
    name: 'email',
    required: false,
    type: String,
    description: 'Filter by email (supports partial match)',
    example: 'john@example.com',
  })
  @ApiQuery({
    name: 'role',
    required: false,
    enum: ['student', 'admin'],
    description: 'Filter by user role',
    example: 'student',
  })
  @ApiQuery({
    name: 'isVerified',
    required: false,
    type: Boolean,
    description: 'Filter by verification status',
    example: true,
  })
  @ApiQuery({
    name: 'oauthProvider',
    required: false,
    type: String,
    description: 'Filter by OAuth provider',
    example: 'google',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search across email, first name, and last name',
    example: 'john',
  })
  @ApiQuery({
    name: 'createdAfter',
    required: false,
    type: String,
    description: 'Filter users created after this date (ISO 8601)',
    example: '2024-01-01',
  })
  @ApiQuery({
    name: 'createdBefore',
    required: false,
    type: String,
    description: 'Filter users created before this date (ISO 8601)',
    example: '2024-12-31',
  })
  @ApiQuery({
    name: 'includeDeleted',
    required: false,
    type: Boolean,
    description: 'Include soft-deleted users',
    example: false,
  })
  async listUsers(@Query() query: ListUsersQueryDto): Promise<CustomApiResponse<ListUsersResponseDto>> {
    const startTime = Date.now();

    this.logger.log(`[ListUsers] Request received with filters: ${JSON.stringify(query)}`);

    try {
      const result = await this.usersService.listUsers(query);

      const duration = Date.now() - startTime;
      this.logger.log(`[ListUsers] Completed successfully in ${duration}ms - Returned ${result.users.length} users`);
      return ResponseHandler.success(result, {
        message: 'Users retrieved successfully',
        metadata: {
          duration,
        },
      });
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[ListUsers] Failed after ${duration}ms:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Get detailed information about a specific user
   *
   * This endpoint provides comprehensive user information including:
   * - Complete user profile
   * - Organization details (if applicable)
   * - Active sessions with device information
   * - All registered devices
   * - Account statistics (sessions, devices, age)
   *
   * Use this endpoint for:
   * - User detail view in admin dashboard
   * - User account auditing
   * - Support investigations
   * - Security reviews
   */
  @Get(':auth_id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get user details by ID',
    description: `
      Retrieve comprehensive details about a specific user.
      
      **Includes:**
      - Basic user information (email, role, verification status)
      - Extended profile (phone, DOB, gender, bio)
      - Organization details (if user belongs to an organization)
      - Active sessions with device and location info
      - All registered devices with trust status
      - Account statistics (session count, device count, account age)
      
      **Use Cases:**
      - User detail page in admin dashboard
      - User support and troubleshooting
      - Security auditing
      - Account investigation
      
      **Performance:**
      - Optimized with parallel data fetching
      - Includes only active sessions
      - Devices sorted by last seen
    `,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User details retrieved successfully',
    type: UserDetailsResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'User details retrieved successfully',
        data: {
          user: {
            id: '46900fa3-59a0-4dc9-8465-0c19371e7ec9',
            email: 'user@example.com',
            role: 'student',
            isVerified: true,
            firstName: 'John',
            lastName: 'Doe',
            profilePictureUrl: 'https://example.com/avatar.jpg',
            oauthProvider: null,
            oauthProviderId: null,
            lastLogin: '2024-01-15T10:30:00Z',
            createdAt: '2024-01-01T00:00:00Z',
            updatedAt: '2024-01-15T10:30:00Z',
            deletedAt: null,
          },
          profile: {
            phoneNumber: '+1234567890',
            dateOfBirth: '1990-01-01',
            gender: 'male',
            avatarUrl: 'https://example.com/avatar.jpg',
            bio: 'Software developer',
            createdAt: '2024-01-01T00:00:00Z',
            updatedAt: '2024-01-15T10:30:00Z',
          },
          organization: {
            id: '987e6543-e21b-12d3-a456-426614174000',
            name: 'Acme Corp',
            slug: 'acme-corp',
            website: 'https://acme.com',
            domain: ['acme.com'],
            logo: 'https://acme.com/logo.png',
            phone: '+1234567890',
            contactEmail: 'contact@acme.com',
            address: '123 Main St',
            createdAt: '2024-01-01T00:00:00Z',
            updatedAt: '2024-01-15T10:30:00Z',
          },
          statistics: {
            totalSessions: 10,
            activeSessions: 2,
            totalDevices: 3,
            trustedDevices: 1,
            lastLogin: '2024-01-15T10:30:00Z',
            accountCreated: '2024-01-01T00:00:00Z',
            accountAgeInDays: 45,
          },
          activeSessions: [
            {
              id: '123e4567-e89b-12d3-a456-426614174000',
              ipAddress: '192.168.1.1',
              userAgent: 'Mozilla/5.0...',
              createdAt: '2024-01-15T10:30:00Z',
              lastSeenAt: '2024-01-15T14:30:00Z',
              revokedAt: null,
              isActive: true,
              device: {
                id: '789e0123-e45b-67d3-a456-426614174000',
                deviceLabel: 'Chrome on Windows',
                isTrusted: false,
              },
            },
          ],
          devices: [
            {
              id: '789e0123-e45b-67d3-a456-426614174000',
              userAgent: 'Mozilla/5.0...',
              ipAddress: '192.168.1.1',
              deviceType: 'desktop',
              os: 'Windows',
              deviceLabel: 'Chrome on Windows',
              isTrusted: false,
              registeredAt: '2024-01-01T10:00:00Z',
              lastActive: '2024-01-15T14:30:00Z',
              sessionCount: 5,
            },
          ],
        },
        metadata: {
          duration: 35,
          timestamp: '2025-10-08T08:30:00.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        error: {
          code: 'NOT_FOUND',
          message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        },
        metadata: {
          timestamp: '2025-10-08T08:30:00.000Z',
          path: '/api/v1/admin/users/123e4567-e89b-12d3-a456-426614174000',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid user ID format',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Validation failed (uuid is expected)',
        error: {
          code: 'BAD_REQUEST',
          message: 'Validation failed (uuid is expected)',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required',
    schema: {
      example: {
        statusCode: 401,
        message: 'Unauthorized',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Admin access required',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'Access denied. Required role(s): admin',
      },
    },
  })
  async getUserDetails(@Param('auth_id') authId: string): Promise<CustomApiResponse<UserDetailsResponseDto>> {
    const startTime = Date.now();

    this.logger.log(`[GetUserDetails] Request for user ID: ${authId}`);

    try {
      const result = await this.usersService.getUserDetails(authId);

      const duration = Date.now() - startTime;
      this.logger.log(`[GetUserDetails] Completed successfully in ${duration}ms`);

      return ResponseHandler.success(result, {
        message: 'User details retrieved successfully',
        metadata: {
          duration,
        },
      });
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[GetUserDetails] Failed after ${duration}ms:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Update user role or verification status
   *
   * This endpoint allows SuperAdmin to:
   * - Change user role (student ↔ admin)
   * - Update verification status
   *
   * **Important:**
   * - All changes are logged for audit trail
   * - Validation prevents unsafe operations
   * - Cannot unverify admin users
   */
  @Patch(':auth_id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update user role or status',
    description: `
      Update user role and verification status.
      
      **Can Update:**
      - User role (student/admin)
      - Email verification status
      
      **Security Features:**
      - All changes logged for audit
      - Prevents unsafe operations
      - Validates business rules
      - Requires admin authentication
      
      **Validations:**
      - Cannot promote OAuth-only users to admin
      - Cannot unverify admin users
      - At least one field must be updated
      - User must exist
      
      **Audit Trail:**
      - Tracks what changed
      - Records old and new values
      - Logs admin who made change
      - Timestamps all modifications
    `,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User updated successfully',
    type: UpdateUserResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'User updated successfully',
        data: {
          id: '46900fa3-59a0-4dc9-8465-0c19371e7ec9',
          email: 'user@example.com',
          role: 'admin',
          isVerified: true,
          updatedAt: '2024-01-15T10:35:00Z',
          updatedFields: ['role', 'isVerified'],
        },
        metadata: {
          duration: 25,
          timestamp: '2025-10-08T09:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        error: {
          code: 'NOT_FOUND',
          message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid update operation',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Cannot promote OAuth-only users to admin role. User must set a password first.',
        error: {
          code: 'BAD_REQUEST',
          message: 'Cannot promote OAuth-only users to admin role. User must set a password first.',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Admin access required',
  })
  async updateUser(
    @Param('auth_id') authId: string,
    @Body() updateDto: UpdateUserDto,
    @CurrentUser('id') adminId?: string,
  ): Promise<CustomApiResponse<UpdateUserResponseDto>> {
    const startTime = Date.now();

    this.logger.log(`[UpdateUser] Request for user ID: ${authId} by admin: ${adminId || 'unknown'}`);
    this.logger.log(`[UpdateUser] Update data: ${JSON.stringify(updateDto)}`);

    try {
      const result = await this.usersService.updateUser(authId, updateDto, adminId);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[UpdateUser] Completed successfully in ${duration}ms. Updated fields: ${result.updatedFields.join(', ')}`,
      );

      return ResponseHandler.success(result, {
        message: 'User updated successfully',
        metadata: {
          duration,
        },
      });
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[UpdateUser] Failed after ${duration}ms:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Deactivate/Delete user account
   *
   * This endpoint performs a soft delete on the user account:
   * - Sets deletedAt timestamp
   * - Revokes all active sessions
   * - Prevents user login
   * - Preserves data for audit trail
   *
   * **Important:**
   * - This is a SOFT DELETE (data remains in database)
   * - User cannot login after deletion
   * - All active sessions are terminated
   * - Account can be restored by admin if needed
   * - All related data (profile, organization) remains intact
   */
  @Delete(':auth_id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Deactivate/Delete user account',
    description: `
      Soft delete a user account, making it inaccessible while preserving data.
      
      **Actions Performed:**
      - Soft delete user account (sets deletedAt timestamp)
      - Revoke all active sessions immediately
      - Prevent future logins
      - Log deletion in audit trail
      
      **Data Preservation:**
      - User record remains in database
      - Profile data is preserved
      - Organization data is preserved
      - Session history is preserved
      - Device information is preserved
      
      **Security:**
      - Requires admin authentication
      - All sessions terminated immediately
      - Action is logged for compliance
      - Prevents accidental re-deletion
      
      **Use Cases:**
      - User account termination
      - Security breach response
      - Compliance requirements
      - Account cleanup
      
      **Note:** This is a soft delete. To permanently remove data, 
      database-level operations are required (not exposed via API).
    `,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User account deactivated successfully',
    type: DeleteUserResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'User account deactivated successfully',
        data: {
          id: '46900fa3-59a0-4dc9-8465-0c19371e7ec9',
          email: 'user@example.com',
          deletedAt: '2024-01-15T10:45:00Z',
          message: 'User account deactivated successfully',
          revokedSessionsCount: 3,
        },
        metadata: {
          duration: 45,
          timestamp: '2025-10-08T10:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        error: {
          code: 'NOT_FOUND',
          message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        },
        metadata: {
          timestamp: '2025-10-08T10:00:00.000Z',
          path: '/api/v1/admin/users/123e4567-e89b-12d3-a456-426614174000',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'User already deleted or invalid request',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'User account is already deactivated. Deleted at: 2024-01-10T08:30:00.000Z',
        error: {
          code: 'BAD_REQUEST',
          message: 'User account is already deactivated. Deleted at: 2024-01-10T08:30:00.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required',
    schema: {
      example: {
        statusCode: 401,
        message: 'Unauthorized',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Admin access required',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'Access denied. Required role(s): admin',
      },
    },
  })
  async deleteUser(
    @Param('auth_id') authId: string,
    @CurrentUser('id') adminId?: string,
  ): Promise<CustomApiResponse<DeleteUserResponseDto>> {
    const startTime = Date.now();

    this.logger.log(`[DeleteUser] Request to delete user ID: ${authId} by admin: ${adminId || 'unknown'}`);

    try {
      const result = await this.usersService.deleteUser(authId, adminId);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[DeleteUser] Completed successfully in ${duration}ms. ` +
          `User: ${result.email}, Revoked sessions: ${result.revokedSessionsCount}`,
      );

      return ResponseHandler.success(result, {
        message: 'User account deactivated successfully',
        metadata: {
          duration,
        },
      });
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[DeleteUser] Failed after ${duration}ms:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Inspect user sessions
   *
   * This endpoint provides comprehensive session information for a user:
   * - All sessions (active and revoked)
   * - Device information for each session
   * - Session statistics and metrics
   * - Filtering by status and date range
   *
   * **Use Cases:**
   * - Security auditing and investigation
   * - Session management and monitoring
   * - User support and troubleshooting
   * - Suspicious activity detection
   * - Compliance and reporting
   */
  @Get('sessions/:auth_id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Inspect user sessions',
    description: `
      Retrieve detailed session information for a specific user with filtering options.
      
      **Features:**
      - Filter by session status (active/revoked/all)
      - Date range filtering
      - Device information included
      - Session duration metrics
      - Comprehensive statistics
      
      **Session Information Includes:**
      - Session ID and creation time
      - IP address and user agent
      - Device information (type, OS, trust status)
      - Activity timestamps (created, last seen, revoked)
      - Session duration
      - Active/revoked status
      
      **Statistics Provided:**
      - Total sessions count
      - Active vs revoked sessions
      - Unique devices used
      - Session date range
      - Average session duration
      
      **Security Use Cases:**
      - Detect unusual login patterns
      - Identify concurrent sessions from different locations
      - Track device usage history
      - Investigate security incidents
      - Monitor session lifetime
      
      **Filtering Options:**
      - status: 'active', 'revoked', or 'all'
      - createdAfter: ISO 8601 date
      - createdBefore: ISO 8601 date
      - includeDevice: boolean (default: true)
    `,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User sessions retrieved successfully',
    type: UserSessionsResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'User sessions retrieved successfully',
        data: {
          userId: '46900fa3-59a0-4dc9-8465-0c19371e7ec9',
          userEmail: 'user@example.com',
          sessions: [
            {
              id: '123e4567-e89b-12d3-a456-426614174000',
              ipAddress: '192.168.1.1',
              userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              createdAt: '2024-01-15T10:30:00Z',
              lastSeenAt: '2024-01-15T14:30:00Z',
              revokedAt: null,
              isActive: true,
              device: {
                id: '789e0123-e45b-67d3-a456-426614174000',
                deviceLabel: 'Chrome on Windows',
                deviceType: 'desktop',
                os: 'Windows 11',
                isTrusted: false,
              },
              durationMinutes: 240,
            },
            {
              id: '987e6543-e21b-12d3-a456-426614174111',
              ipAddress: '10.0.0.5',
              userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)',
              createdAt: '2024-01-14T08:00:00Z',
              lastSeenAt: '2024-01-14T18:00:00Z',
              revokedAt: '2024-01-14T18:00:00Z',
              isActive: false,
              device: {
                id: '456e0123-e45b-67d3-a456-426614174001',
                deviceLabel: 'Safari on iPhone',
                deviceType: 'mobile',
                os: 'iOS 16',
                isTrusted: true,
              },
              durationMinutes: 600,
            },
          ],
          statistics: {
            totalSessions: 15,
            activeSessions: 3,
            revokedSessions: 12,
            uniqueDevices: 5,
            mostRecentSession: '2024-01-15T10:30:00Z',
            oldestSession: '2024-01-01T08:00:00Z',
            averageDurationMinutes: 180,
          },
          filters: {
            status: 'all',
            includeDevice: true,
          },
        },
        metadata: {
          duration: 35,
          timestamp: '2025-10-08T11:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        error: {
          code: 'NOT_FOUND',
          message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        },
        metadata: {
          timestamp: '2025-10-08T11:00:00.000Z',
          path: '/api/v1/admin/sessions/123e4567-e89b-12d3-a456-426614174000',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid query parameters',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Validation failed',
        error: {
          code: 'BAD_REQUEST',
          message: 'Invalid date format for createdAfter',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required',
    schema: {
      example: {
        statusCode: 401,
        message: 'Unauthorized',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Admin access required',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'Access denied. Required role(s): admin',
      },
    },
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: SessionStatus,
    description: 'Filter by session status (active/revoked/all)',
    example: SessionStatus.ALL,
  })
  @ApiQuery({
    name: 'createdAfter',
    required: false,
    type: String,
    description: 'Filter sessions created after this date (ISO 8601)',
    example: '2024-01-01T00:00:00Z',
  })
  @ApiQuery({
    name: 'createdBefore',
    required: false,
    type: String,
    description: 'Filter sessions created before this date (ISO 8601)',
    example: '2024-12-31T23:59:59Z',
  })
  @ApiQuery({
    name: 'includeDevice',
    required: false,
    type: Boolean,
    description: 'Include device information for each session',
    example: true,
  })
  async getUserSessions(
    @Param('auth_id') authId: string,
    @Query() query: UserSessionsQueryDto,
  ): Promise<CustomApiResponse<UserSessionsResponseDto>> {
    const startTime = Date.now();

    this.logger.log(`[GetUserSessions] Request for user ID: ${authId} with filters: ${JSON.stringify(query)}`);

    try {
      const result = await this.usersService.getUserSessions(authId, query);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[GetUserSessions] Completed successfully in ${duration}ms. ` +
          `Retrieved ${result.sessions.length} sessions (${result.statistics.activeSessions} active)`,
      );

      return ResponseHandler.success(result, {
        message: 'User sessions retrieved successfully',
        metadata: {
          duration,
        },
      });
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[GetUserSessions] Failed after ${duration}ms:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Inspect user devices
   *
   * This endpoint provides comprehensive device information for a user:
   * - All registered devices
   * - Device trust status
   * - Session counts per device
   * - Device activity metrics
   * - Filtering by trust status and device type
   *
   * **Use Cases:**
   * - Security auditing and investigation
   * - Device management
   * - User support and troubleshooting
   * - Suspicious device detection
   * - Compliance reporting
   */
  @Get('devices/:auth_id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Inspect user devices',
    description: `
      Retrieve detailed device information for a specific user with filtering options.
      
      **Features:**
      - Filter by trust status (trusted/untrusted/all)
      - Filter by device type (desktop/mobile/tablet/all)
      - Date range filtering
      - Session count enrichment
      - Activity metrics
      - Comprehensive statistics
      
      **Device Information Includes:**
      - Device ID and registration time
      - IP address and user agent
      - Device type, OS, and app version
      - Trust status
      - Last activity timestamp
      - Session counts (total and active)
      - Activity age metrics
      
      **Statistics Provided:**
      - Total devices count
      - Trusted vs untrusted breakdown
      - Active devices count
      - Device type distribution
      - OS distribution
      - Activity patterns
      
      **Security Use Cases:**
      - Identify untrusted devices
      - Detect unusual device registrations
      - Track device usage patterns
      - Investigate security incidents
      - Monitor device activity
      
      **Filtering Options:**
      - trustStatus: 'trusted', 'untrusted', or 'all'
      - deviceType: 'desktop', 'mobile', 'tablet', or 'all'
      - registeredAfter: ISO 8601 date
      - lastActiveAfter: ISO 8601 date
      - includeSessionCount: boolean (default: true)
      - includeActiveSessionCount: boolean (default: true)
    `,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User devices retrieved successfully',
    type: UserDevicesResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'User devices retrieved successfully',
        data: {
          userId: '46900fa3-59a0-4dc9-8465-0c19371e7ec9',
          userEmail: 'user@example.com',
          devices: [
            {
              id: '789e0123-e45b-67d3-a456-426614174000',
              userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              ipAddress: '192.168.1.1',
              deviceType: 'desktop',
              os: 'Windows 11',
              appVersion: '1.0.0',
              deviceLabel: 'Chrome on Windows',
              isTrusted: true,
              registeredAt: '2024-01-01T10:00:00Z',
              lastActive: '2024-01-15T14:30:00Z',
              totalSessions: 10,
              activeSessions: 2,
              daysSinceLastActive: 0,
              daysSinceRegistration: 45,
              isCurrentlyActive: true,
            },
            {
              id: '456e0123-e45b-67d3-a456-426614174001',
              userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)',
              ipAddress: '10.0.0.5',
              deviceType: 'mobile',
              os: 'iOS 16',
              appVersion: null,
              deviceLabel: 'Safari on iPhone',
              isTrusted: false,
              registeredAt: '2024-01-05T08:00:00Z',
              lastActive: '2024-01-10T18:00:00Z',
              totalSessions: 5,
              activeSessions: 0,
              daysSinceLastActive: 5,
              daysSinceRegistration: 40,
              isCurrentlyActive: false,
            },
          ],
          statistics: {
            totalDevices: 5,
            trustedDevices: 2,
            untrustedDevices: 3,
            activeDevices: 2,
            deviceTypeBreakdown: {
              desktop: 3,
              mobile: 2,
            },
            osBreakdown: {
              'Windows 11': 2,
              'iOS 16': 1,
              'Android 13': 1,
              macOS: 1,
            },
            mostRecentDevice: '2024-01-15T10:00:00Z',
            oldestDevice: '2024-01-01T08:00:00Z',
            mostRecentActivity: '2024-01-15T14:30:00Z',
            averageDaysSinceActivity: 3,
          },
          filters: {
            trustStatus: 'all',
            includeSessionCount: true,
            includeActiveSessionCount: true,
          },
        },
        metadata: {
          duration: 40,
          timestamp: '2025-10-08T12:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        error: {
          code: 'NOT_FOUND',
          message: 'User with ID 123e4567-e89b-12d3-a456-426614174000 not found',
        },
        metadata: {
          timestamp: '2025-10-08T12:00:00.000Z',
          path: '/api/v1/admin/devices/123e4567-e89b-12d3-a456-426614174000',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid query parameters',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Validation failed',
        error: {
          code: 'BAD_REQUEST',
          message: 'Invalid date format for registeredAfter',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication required',
    schema: {
      example: {
        statusCode: 401,
        message: 'Unauthorized',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Admin access required',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'Access denied. Required role(s): admin',
      },
    },
  })
  @ApiQuery({
    name: 'trustStatus',
    required: false,
    enum: DeviceTrustStatus,
    description: 'Filter by device trust status (trusted/untrusted/all)',
    example: DeviceTrustStatus.ALL,
  })
  @ApiQuery({
    name: 'deviceType',
    required: false,
    enum: DeviceTypeFilter,
    description: 'Filter by device type (desktop/mobile/tablet/all)',
    example: DeviceTypeFilter.ALL,
  })
  @ApiQuery({
    name: 'registeredAfter',
    required: false,
    type: String,
    description: 'Filter devices registered after this date (ISO 8601)',
    example: '2024-01-01T00:00:00Z',
  })
  @ApiQuery({
    name: 'lastActiveAfter',
    required: false,
    type: String,
    description: 'Filter devices by last activity after this date (ISO 8601)',
    example: '2024-01-01T00:00:00Z',
  })
  @ApiQuery({
    name: 'includeSessionCount',
    required: false,
    type: Boolean,
    description: 'Include total session count for each device',
    example: true,
  })
  @ApiQuery({
    name: 'includeActiveSessionCount',
    required: false,
    type: Boolean,
    description: 'Include active session count for each device',
    example: true,
  })
  async getUserDevices(
    @Param('auth_id') authId: string,
    @Query() query: UserDevicesQueryDto,
  ): Promise<CustomApiResponse<UserDevicesResponseDto>> {
    const startTime = Date.now();

    this.logger.log(`[GetUserDevices] Request for user ID: ${authId} with filters: ${JSON.stringify(query)}`);

    try {
      const result = await this.usersService.getUserDevices(authId, query);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[GetUserDevices] Completed successfully in ${duration}ms. ` +
          `Retrieved ${result.devices.length} devices (${result.statistics.activeDevices} active)`,
      );

      return ResponseHandler.success(result, {
        message: 'User devices retrieved successfully',
        metadata: {
          duration,
        },
      });
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[GetUserDevices] Failed after ${duration}ms:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }
}
