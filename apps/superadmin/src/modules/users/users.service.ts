import { Injectable, Logger, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder, IsNull } from 'typeorm';
import { Auth, UsersProfile, Organization, Session, DeviceInfo, UserRole } from '@acme/database';
import { ListUsersQueryDto, ListUsersResponseDto, UserResponseDto, PaginationMetaDto } from './dto/list-users.dto.js';
import { UserDetailsResponseDto, DeviceDetailDto, UserStatisticsDto } from './dto/user-details.dto.js';
import { UpdateUserDto, UpdateUserResponseDto, AuditLogEntryDto } from './dto/update-user.dto.js';
import { DeleteUserResponseDto } from './dto/delete-user.dto.js';
import {
  UserSessionsQueryDto,
  UserSessionsResponseDto,
  SessionDetailDto,
  SessionStatisticsDto,
  SessionStatus,
} from './dto/user-sessions.dto.js';
import {
  UserDevicesQueryDto,
  UserDevicesResponseDto,
  DeviceDetailDto as DeviceInspectionDto,
  DeviceStatisticsDto,
  DeviceTrustStatus,
  DeviceTypeFilter,
} from './dto/user-devices.dto.js';

/**
 * UsersService
 *
 * Professional service for managing users in SuperAdmin panel.
 * Implements advanced filtering, pagination, sorting, and query optimization.
 *
 * Features:
 * - Advanced filtering with multiple criteria
 * - Efficient pagination with metadata
 * - Flexible sorting on multiple fields
 * - Query optimization with eager loading
 * - Proper error handling and logging
 * - Type-safe operations
 */
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(Auth)
    private readonly authRepo: Repository<Auth>,
    @InjectRepository(UsersProfile)
    private readonly userProfileRepo: Repository<UsersProfile>,
    @InjectRepository(Organization)
    private readonly organizationRepo: Repository<Organization>,
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    @InjectRepository(DeviceInfo)
    private readonly deviceRepo: Repository<DeviceInfo>,
  ) {}

  /**
   * List all users with advanced filtering, pagination, and sorting
   *
   * @param query - Query parameters for filtering and pagination
   * @returns Paginated list of users with metadata
   */
  async listUsers(query: ListUsersQueryDto): Promise<ListUsersResponseDto> {
    const startTime = Date.now();
    this.logger.log(`Listing users with filters: ${JSON.stringify(query)}`);

    try {
      const queryBuilder = this.buildUsersQuery(query);

      const totalItems = await queryBuilder.getCount();

      const skip = ((query.page ?? 1) - 1) * (query.limit ?? 20);
      queryBuilder.skip(skip).take(query.limit ?? 20);

      const users = await queryBuilder.getMany();

      const enrichedUsers = await this.enrichUsersData(users);

      const pagination = this.calculatePagination(query.page ?? 1, query.limit ?? 20, totalItems);

      const filters = this.extractFilters(query);

      const duration = Date.now() - startTime;
      this.logger.log(`Listed ${users.length} users (total: ${totalItems}) in ${duration}ms`);

      return {
        users: enrichedUsers,
        pagination,
        filters,
      };
    } catch (error) {
      this.logger.error('Error listing users:', error);
      throw error;
    }
  }

  /**
   * Build the base query with all filters applied
   *
   * @private
   */
  private buildUsersQuery(query: ListUsersQueryDto): SelectQueryBuilder<Auth> {
    const qb = this.authRepo
      .createQueryBuilder('auth')
      .select([
        'auth.id',
        'auth.email',
        'auth.role',
        'auth.isVerified',
        'auth.lastLogin',
        'auth.oauthProvider',
        'auth.oauthProviderId',
        'auth.firstName',
        'auth.lastName',
        'auth.profilePictureUrl',
        'auth.createdAt',
        'auth.updatedAt',
        'auth.deletedAt',
      ]);

    this.applyFilters(qb, query);

    this.applySorting(qb, query);

    return qb;
  }

  /**
   * Apply all filters to the query builder
   *
   * @private
   */
  private applyFilters(qb: SelectQueryBuilder<Auth>, query: ListUsersQueryDto): void {
    if (query.email) {
      if (query.email.includes('%') || query.email.includes('_')) {
        qb.andWhere('auth.email ILIKE :email', { email: query.email });
      } else if (query.email.includes('@')) {
        qb.andWhere('auth.email = :email', { email: query.email });
      } else {
        qb.andWhere('auth.email ILIKE :email', {
          email: `%${query.email}%`,
        });
      }
    }

    if (query.role) {
      qb.andWhere('auth.role = :role', { role: query.role });
    }

    if (query.isVerified !== undefined) {
      qb.andWhere('auth.isVerified = :isVerified', {
        isVerified: query.isVerified,
      });
    }

    if (query.oauthProvider) {
      qb.andWhere('auth.oauthProvider = :oauthProvider', {
        oauthProvider: query.oauthProvider,
      });
    }

    if (query.firstName) {
      qb.andWhere('auth.firstName ILIKE :firstName', {
        firstName: `%${query.firstName}%`,
      });
    }

    if (query.lastName) {
      qb.andWhere('auth.lastName ILIKE :lastName', {
        lastName: `%${query.lastName}%`,
      });
    }

    if (query.createdAfter) {
      qb.andWhere('auth.createdAt >= :createdAfter', {
        createdAfter: new Date(query.createdAfter),
      });
    }

    if (query.createdBefore) {
      qb.andWhere('auth.createdAt <= :createdBefore', {
        createdBefore: new Date(query.createdBefore),
      });
    }

    if (query.lastLoginAfter) {
      qb.andWhere('auth.lastLogin >= :lastLoginAfter', {
        lastLoginAfter: new Date(query.lastLoginAfter),
      });
    }

    if (query.search) {
      qb.andWhere('(auth.email ILIKE :search OR auth.firstName ILIKE :search OR auth.lastName ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    if (query.userId) {
      qb.andWhere('auth.id = :userId', { userId: query.userId });
    }

    if (!query.includeDeleted) {
      qb.andWhere('auth.deletedAt IS NULL');
    }
  }

  /**
   * Apply sorting to the query builder
   *
   * @private
   */
  private applySorting(qb: SelectQueryBuilder<Auth>, query: ListUsersQueryDto): void {
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'DESC';

    const fieldMap: Record<string, string> = {
      email: 'auth.email',
      createdAt: 'auth.createdAt',
      updatedAt: 'auth.updatedAt',
      lastLogin: 'auth.lastLogin',
      role: 'auth.role',
      isVerified: 'auth.isVerified',
    };

    const sortField = fieldMap[sortBy] || 'auth.createdAt';
    qb.orderBy(sortField, sortOrder);

    qb.addOrderBy('auth.id', 'ASC');
  }

  /**
   * Enrich user data with profiles, organizations, and session counts
   *
   * @private
   */
  private async enrichUsersData(users: Auth[]): Promise<UserResponseDto[]> {
    if (users.length === 0) {
      return [];
    }

    const userIds = users.map((u) => u.id);

    const [profiles, organizations, sessionCounts] = await Promise.all([
      this.userProfileRepo
        .createQueryBuilder('profile')
        .where('profile.authId IN (:...userIds)', { userIds })
        .getMany(),

      this.organizationRepo.createQueryBuilder('org').where('org.authId IN (:...userIds)', { userIds }).getMany(),

      // Count active sessions (not revoked)
      this.sessionRepo
        .createQueryBuilder('session')
        .select('session.authId', 'authId')
        .addSelect('COUNT(*)', 'count')
        .where('session.authId IN (:...userIds)', { userIds })
        .andWhere('session.revokedAt IS NULL')
        .groupBy('session.authId')
        .getRawMany(),
    ]);

    // Create lookup maps for O(1) access
    const profileMap = new Map(profiles.map((p) => [p.authId, p]));
    const orgMap = new Map(organizations.map((o) => [o.authId, o]));
    const sessionCountMap = new Map(sessionCounts.map((s) => [s.authId, parseInt(s.count, 10)]));

    // Enrich each user
    return users.map((user) => {
      const profile = profileMap.get(user.id);
      const org = orgMap.get(user.id);
      const sessionCount = sessionCountMap.get(user.id) || 0;

      return {
        id: user.id,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        lastLogin: user.lastLogin,
        oauthProvider: user.oauthProvider,
        oauthProviderId: user.oauthProviderId,
        // ✅ Get name fields from profile (single source of truth)
        firstName: profile?.firstName || 'User',
        lastName: profile?.lastName || 'Unknown',
        profilePictureUrl: profile?.avatarUrl || null,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        deletedAt: user.deletedAt,
        profile: profile
          ? {
              phoneNumber: profile.phoneNumber,
              dateOfBirth: profile.dateOfBirth,
              gender: profile.gender,
              avatarUrl: profile.avatarUrl,
              bio: profile.bio,
            }
          : null,
        organization: org
          ? {
              id: org.id,
              name: org.name,
              slug: org.slug,
            }
          : null,
        activeSessionCount: sessionCount,
      };
    });
  }

  /**
   * Calculate pagination metadata
   *
   * @private
   */
  private calculatePagination(page: number, limit: number, totalItems: number): PaginationMetaDto {
    const totalPages = Math.ceil(totalItems / limit);
    const hasNextPage = page < totalPages;
    const hasPreviousPage = page > 1;

    return {
      currentPage: page,
      itemsPerPage: limit,
      totalItems,
      totalPages,
      hasNextPage,
      hasPreviousPage,
    };
  }

  /**
   * Extract applied filters (excluding pagination and sorting)
   *
   * @private
   */
  private extractFilters(query: ListUsersQueryDto): Partial<ListUsersQueryDto> {
    const filters: Partial<ListUsersQueryDto> = {};

    if (query.email) filters.email = query.email;
    if (query.role) filters.role = query.role;
    if (query.isVerified !== undefined) filters.isVerified = query.isVerified;
    if (query.oauthProvider) filters.oauthProvider = query.oauthProvider;
    if (query.firstName) filters.firstName = query.firstName;
    if (query.lastName) filters.lastName = query.lastName;
    if (query.createdAfter) filters.createdAfter = query.createdAfter;
    if (query.createdBefore) filters.createdBefore = query.createdBefore;
    if (query.lastLoginAfter) filters.lastLoginAfter = query.lastLoginAfter;
    if (query.search) filters.search = query.search;
    if (query.userId) filters.userId = query.userId;
    if (query.includeDeleted) filters.includeDeleted = query.includeDeleted;

    return filters;
  }

  /**
   * Get detailed information about a specific user
   *
   * @param authId - User's auth ID
   * @returns Complete user details with profile, organization, sessions, and devices
   * @throws NotFoundException if user not found
   */
  async getUserDetails(authId: string): Promise<UserDetailsResponseDto> {
    const startTime = Date.now();
    this.logger.log(`Fetching details for user: ${authId}`);

    try {
      // Fetch user
      const user = await this.authRepo.findOne({
        where: { id: authId },
        select: [
          'id',
          'email',
          'role',
          'isVerified',
          // ✅ Removed firstName, lastName, profilePictureUrl (moved to users_profile)
          'oauthProvider',
          'oauthProviderId',
          'lastLogin',
          'createdAt',
          'updatedAt',
          'deletedAt',
        ],
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${authId} not found`);
      }

      const [profile, organization, sessions, devices] = await Promise.all([
        this.userProfileRepo.findOne({ where: { authId } }),

        this.organizationRepo.findOne({ where: { authId } }),

        this.sessionRepo.find({
          where: { authId },
          order: { createdAt: 'DESC' },
          relations: ['device'],
        }),

        this.deviceRepo.find({
          where: { authId },
          order: { lastActive: 'DESC' },
        }),
      ]);

      const statistics = this.calculateUserStatistics(user, sessions, devices);

      // Format active sessions
      const activeSessions = sessions
        .filter((s) => !s.revokedAt)
        .map((session) => ({
          id: session.id,
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
          createdAt: session.createdAt,
          lastSeenAt: session.lastSeenAt,
          revokedAt: session.revokedAt,
          isActive: !session.revokedAt,
          device: session.device
            ? {
                id: session.device.id,
                deviceLabel: session.device.deviceLabel,
                isTrusted: session.device.isTrusted,
              }
            : null,
        }));

      const formattedDevices = await this.formatDevicesWithCounts(devices, authId);

      const duration = Date.now() - startTime;
      this.logger.log(`User details fetched successfully in ${duration}ms`);

      return {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
          // ✅ Get name fields from profile (single source of truth)
          firstName: profile?.firstName || 'User',
          lastName: profile?.lastName || 'Unknown',
          profilePictureUrl: profile?.avatarUrl || null,
          oauthProvider: user.oauthProvider,
          oauthProviderId: user.oauthProviderId,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          deletedAt: user.deletedAt,
        },
        profile: profile
          ? {
              phoneNumber: profile.phoneNumber,
              dateOfBirth: profile.dateOfBirth,
              gender: profile.gender,
              avatarUrl: profile.avatarUrl,
              bio: profile.bio,
              createdAt: profile.createdAt,
              updatedAt: profile.updatedAt,
            }
          : null,
        organization: organization
          ? {
              id: organization.id,
              name: organization.name,
              slug: organization.slug,
              website: organization.website,
              logo: organization.logo,
              phone: organization.phone,
              contactEmail: organization.contactEmail,
              address: organization.address,
              createdAt: organization.createdAt,
              updatedAt: organization.updatedAt,
            }
          : null,
        statistics,
        activeSessions,
        devices: formattedDevices,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(`Error fetching user details for ${authId}:`, error);
      throw error;
    }
  }

  /**
   * Calculate user statistics
   *
   * @private
   */
  private calculateUserStatistics(user: Auth, sessions: Session[], devices: DeviceInfo[]): UserStatisticsDto {
    const activeSessions = sessions.filter((s) => !s.revokedAt).length;
    const trustedDevices = devices.filter((d) => d.isTrusted).length;

    const accountAgeInDays = Math.floor((Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24));

    return {
      totalSessions: sessions.length,
      activeSessions,
      totalDevices: devices.length,
      trustedDevices,
      lastLogin: user.lastLogin,
      accountCreated: user.createdAt,
      accountAgeInDays,
    };
  }

  /**
   * Format devices with their session counts
   *
   * @private
   */
  private async formatDevicesWithCounts(devices: DeviceInfo[], authId: string): Promise<DeviceDetailDto[]> {
    if (devices.length === 0) {
      return [];
    }

    const deviceIds = devices.map((d) => d.id);

    // Get session counts per device
    const sessionCounts = await this.sessionRepo
      .createQueryBuilder('session')
      .select('session.deviceId', 'deviceId')
      .addSelect('COUNT(*)', 'count')
      .where('session.authId = :authId', { authId })
      .andWhere('session.deviceId IN (:...deviceIds)', { deviceIds })
      .groupBy('session.deviceId')
      .getRawMany();

    const sessionCountMap = new Map(sessionCounts.map((s) => [s.deviceId, parseInt(s.count, 10)]));

    return devices.map((device) => ({
      id: device.id,
      userAgent: device.userAgent,
      ipAddress: device.ipAddress,
      deviceType: device.deviceType,
      os: device.os,
      deviceLabel: device.deviceLabel,
      isTrusted: device.isTrusted,
      registeredAt: device.registeredAt,
      lastActive: device.lastActive,
      sessionCount: sessionCountMap.get(device.id) || 0,
    }));
  }

  /**
   * Update user role, status, or basic information
   *
   * @param authId - User's auth ID
   * @param updateDto - Fields to update
   * @param adminId - ID of admin performing the update (for audit)
   * @returns Updated user information with change tracking
   * @throws NotFoundException if user not found
   * @throws BadRequestException if invalid update
   * @throws ConflictException if update would cause data conflict
   */
  async updateUser(authId: string, updateDto: UpdateUserDto, adminId?: string): Promise<UpdateUserResponseDto> {
    const startTime = Date.now();
    this.logger.log(`Updating user ${authId} with data: ${JSON.stringify(updateDto)}`);

    try {
      // Fetch existing user
      const user = await this.authRepo.findOne({
        where: { id: authId },
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${authId} not found`);
      }

      // Validate the update
      this.validateUpdate(user, updateDto);

      // Track changes for audit
      const updatedFields: string[] = [];
      const auditLog: AuditLogEntryDto[] = [];

      // Update role
      if (updateDto.role !== undefined && updateDto.role !== user.role) {
        auditLog.push({
          field: 'role',
          oldValue: user.role,
          newValue: updateDto.role,
          changedAt: new Date(),
          changedBy: adminId || 'system',
        });
        user.role = updateDto.role;
        updatedFields.push('role');
      }

      // Update verification status
      if (updateDto.isVerified !== undefined && updateDto.isVerified !== user.isVerified) {
        auditLog.push({
          field: 'isVerified',
          oldValue: user.isVerified,
          newValue: updateDto.isVerified,
          changedAt: new Date(),
          changedBy: adminId || 'system',
        });
        user.isVerified = updateDto.isVerified;
        updatedFields.push('isVerified');
      }

      // Save if there are changes
      if (updatedFields.length > 0) {
        await this.authRepo.save(user);

        const duration = Date.now() - startTime;
        this.logger.log(`User ${authId} updated successfully in ${duration}ms. Fields: ${updatedFields.join(', ')}`);

        // Log audit trail
        if (auditLog.length > 0) {
          this.logger.log(`Audit log: ${JSON.stringify(auditLog)}`);
        }
      } else {
        this.logger.log(`No changes made to user ${authId}`);
      }

      return {
        id: user.id,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        updatedAt: user.updatedAt,
        updatedFields,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      this.logger.error(`Error updating user ${authId}:`, error);
      throw error;
    }
  }

  /**
   * Validate update operation
   *
   * @private
   */
  private validateUpdate(user: Auth, updateDto: UpdateUserDto): void {
    // Prevent promoting OAuth users to admin (they don't have passwords)
    if (updateDto.role === UserRole.ADMIN && user.oauthProvider && !user.passwordHash) {
      throw new BadRequestException('Cannot promote OAuth-only users to admin role. User must set a password first.');
    }

    // Prevent unverifying admin users
    if (updateDto.isVerified === false && user.role === UserRole.ADMIN) {
      throw new BadRequestException('Cannot unverify admin users for security reasons.');
    }

    // Validate at least one field is being updated
    if (updateDto.role === undefined && updateDto.isVerified === undefined) {
      throw new BadRequestException('At least one field must be provided for update');
    }
  }

  /**
   * Deactivate/Delete user account (soft delete)
   *
   * This operation performs a soft delete, setting the deletedAt timestamp.
   * The user account and related data remain in the database for audit purposes
   * but the account becomes inaccessible for login and API operations.
   *
   * **Actions performed:**
   * - Soft delete the user account (set deletedAt)
   * - Revoke all active sessions
   * - Log the deletion for audit trail
   *
   * **Note:**
   * - This is a soft delete - data remains in database
   * - User cannot login after deletion
   * - Account can be restored by clearing deletedAt
   * - All related data (profile, sessions, devices) remain intact
   *
   * @param authId - User's auth ID to delete
   * @param adminId - ID of admin performing the deletion (for audit)
   * @returns Deletion confirmation with details
   * @throws NotFoundException if user not found
   * @throws BadRequestException if user already deleted
   */
  async deleteUser(authId: string, adminId?: string): Promise<DeleteUserResponseDto> {
    const startTime = Date.now();
    this.logger.log(`[DeleteUser] Request to delete user ${authId} by admin: ${adminId || 'unknown'}`);

    try {
      // Fetch the user (including soft-deleted ones to provide better error message)
      const user = await this.authRepo.findOne({
        where: { id: authId },
        withDeleted: true, // Include soft-deleted users
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${authId} not found`);
      }

      // Check if already deleted
      if (user.deletedAt) {
        throw new BadRequestException(
          `User account is already deactivated. Deleted at: ${user.deletedAt.toISOString()}`,
        );
      }

      // Revoke all active sessions for this user
      const activeSessions = await this.sessionRepo.find({
        where: { authId, revokedAt: IsNull() },
      });

      const revokePromises = activeSessions.map(async (session) => {
        session.revokedAt = new Date();
        return this.sessionRepo.save(session);
      });

      await Promise.all(revokePromises);

      // Perform soft delete
      await this.authRepo.softDelete(authId);

      // Fetch updated user to get deletedAt timestamp
      const deletedUser = await this.authRepo.findOne({
        where: { id: authId },
        withDeleted: true,
      });

      const duration = Date.now() - startTime;
      this.logger.log(
        `[DeleteUser] User ${authId} deleted successfully in ${duration}ms. ` +
          `Revoked ${activeSessions.length} active sessions. ` +
          `Performed by admin: ${adminId || 'unknown'}`,
      );

      // Log audit trail
      this.logger.log(
        `[Audit] User deletion - User: ${user.email} (${authId}), ` +
          `Admin: ${adminId || 'unknown'}, ` +
          `Timestamp: ${deletedUser?.deletedAt?.toISOString()}`,
      );

      return {
        id: authId,
        email: user.email,
        deletedAt: deletedUser?.deletedAt || new Date(),
        message: 'User account deactivated successfully',
        revokedSessionsCount: activeSessions.length,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[DeleteUser] Failed to delete user ${authId} after ${duration}ms:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Get detailed session information for a specific user
   *
   * This method retrieves and analyzes all sessions for a user with:
   * - Filtering by status (active/revoked/all)
   * - Date range filtering
   * - Device information enrichment
   * - Session statistics calculation
   * - Duration metrics
   *
   * **Use Cases:**
   * - Security auditing
   * - Session management
   * - User support
   * - Suspicious activity investigation
   *
   * @param authId - User's auth ID
   * @param query - Filter and options for sessions
   * @returns Complete session information with statistics
   * @throws NotFoundException if user not found
   */
  async getUserSessions(authId: string, query: UserSessionsQueryDto = {}): Promise<UserSessionsResponseDto> {
    const startTime = Date.now();
    this.logger.log(`[GetUserSessions] Fetching sessions for user: ${authId} with filters: ${JSON.stringify(query)}`);

    try {
      // Verify user exists
      const user = await this.authRepo.findOne({
        where: { id: authId },
        select: ['id', 'email'],
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${authId} not found`);
      }

      // Build session query with filters
      const sessionsQuery = this.buildSessionsQuery(authId, query);

      // Fetch sessions with optional device relations
      const sessions = await sessionsQuery.getMany();

      // Enrich sessions with calculated fields
      const enrichedSessions = this.enrichSessionsData(sessions);

      // Calculate statistics
      const statistics = this.calculateSessionStatistics(sessions);

      // Extract applied filters
      const filters = this.extractSessionFilters(query);

      const duration = Date.now() - startTime;
      this.logger.log(`[GetUserSessions] Retrieved ${sessions.length} sessions for user ${authId} in ${duration}ms`);

      return {
        userId: user.id,
        userEmail: user.email,
        sessions: enrichedSessions,
        statistics,
        filters,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[GetUserSessions] Failed to fetch sessions for user ${authId} after ${duration}ms:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Build sessions query with filters
   *
   * @private
   */
  private buildSessionsQuery(authId: string, query: UserSessionsQueryDto): SelectQueryBuilder<Session> {
    const qb = this.sessionRepo
      .createQueryBuilder('session')
      .where('session.authId = :authId', { authId })
      .orderBy('session.createdAt', 'DESC');

    // Include device if requested (default true)
    if (query.includeDevice !== false) {
      qb.leftJoinAndSelect('session.device', 'device');
    }

    // Filter by status
    if (query.status) {
      if (query.status === SessionStatus.ACTIVE) {
        qb.andWhere('session.revokedAt IS NULL');
      } else if (query.status === SessionStatus.REVOKED) {
        qb.andWhere('session.revokedAt IS NOT NULL');
      }
      // SessionStatus.ALL - no additional filter
    }

    // Date range filters
    if (query.createdAfter) {
      qb.andWhere('session.createdAt >= :createdAfter', {
        createdAfter: new Date(query.createdAfter),
      });
    }

    if (query.createdBefore) {
      qb.andWhere('session.createdAt <= :createdBefore', {
        createdBefore: new Date(query.createdBefore),
      });
    }

    return qb;
  }

  /**
   * Enrich sessions with calculated fields
   *
   * @private
   */
  private enrichSessionsData(sessions: Session[]): SessionDetailDto[] {
    return sessions.map((session) => {
      const endTime = session.revokedAt || session.lastSeenAt || new Date();
      const durationMs = endTime.getTime() - session.createdAt.getTime();
      const durationMinutes = Math.floor(durationMs / (1000 * 60));

      return {
        id: session.id,
        ipAddress: session.ipAddress || null,
        userAgent: session.userAgent || null,
        createdAt: session.createdAt,
        lastSeenAt: session.lastSeenAt || null,
        revokedAt: session.revokedAt || null,
        isActive: !session.revokedAt,
        device: session.device
          ? {
              id: session.device.id,
              deviceLabel: session.device.deviceLabel ?? null,
              deviceType: session.device.deviceType ?? null,
              os: session.device.os ?? null,
              isTrusted: session.device.isTrusted,
            }
          : null,
        durationMinutes: durationMinutes > 0 ? durationMinutes : null,
      };
    });
  }

  /**
   * Calculate session statistics
   *
   * @private
   */
  private calculateSessionStatistics(sessions: Session[]): SessionStatisticsDto {
    const activeSessions = sessions.filter((s) => !s.revokedAt);
    const revokedSessions = sessions.filter((s) => s.revokedAt);

    // Count unique devices
    const uniqueDeviceIds = new Set(sessions.filter((s) => s.deviceId).map((s) => s.deviceId));

    // Find most recent and oldest sessions
    const sortedByDate = [...sessions].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const mostRecentSession = sortedByDate[0]?.createdAt || null;
    const oldestSession = sortedByDate[sortedByDate.length - 1]?.createdAt || null;

    // Calculate average duration for revoked sessions (completed sessions)
    let averageDurationMinutes: number | null = null;
    if (revokedSessions.length > 0) {
      const totalDuration = revokedSessions.reduce((sum, session) => {
        if (session.revokedAt) {
          const duration = session.revokedAt.getTime() - session.createdAt.getTime();
          return sum + duration;
        }
        return sum;
      }, 0);
      averageDurationMinutes = Math.floor(totalDuration / (revokedSessions.length * 1000 * 60));
    }

    return {
      totalSessions: sessions.length,
      activeSessions: activeSessions.length,
      revokedSessions: revokedSessions.length,
      uniqueDevices: uniqueDeviceIds.size,
      mostRecentSession,
      oldestSession,
      averageDurationMinutes,
    };
  }

  /**
   * Extract applied session filters
   *
   * @private
   */
  private extractSessionFilters(query: UserSessionsQueryDto): Partial<UserSessionsQueryDto> {
    const filters: Partial<UserSessionsQueryDto> = {};

    if (query.status) filters.status = query.status;
    if (query.createdAfter) filters.createdAfter = query.createdAfter;
    if (query.createdBefore) filters.createdBefore = query.createdBefore;
    if (query.includeDevice !== undefined) filters.includeDevice = query.includeDevice;

    return filters;
  }

  /**
   * Get detailed device information for a specific user
   *
   * This method retrieves and analyzes all devices for a user with:
   * - Filtering by trust status and device type
   * - Date range filtering
   * - Session count enrichment
   * - Device statistics calculation
   * - Activity metrics
   *
   * **Use Cases:**
   * - Security auditing
   * - Device management
   * - User support
   * - Suspicious device detection
   * - Compliance reporting
   *
   * @param authId - User's auth ID
   * @param query - Filter and options for devices
   * @returns Complete device information with statistics
   * @throws NotFoundException if user not found
   */
  async getUserDevices(authId: string, query: UserDevicesQueryDto = {}): Promise<UserDevicesResponseDto> {
    const startTime = Date.now();
    this.logger.log(`[GetUserDevices] Fetching devices for user: ${authId} with filters: ${JSON.stringify(query)}`);

    try {
      // Verify user exists
      const user = await this.authRepo.findOne({
        where: { id: authId },
        select: ['id', 'email'],
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${authId} not found`);
      }

      // Build device query with filters
      const devicesQuery = this.buildDevicesQuery(authId, query);

      // Fetch devices
      const devices = await devicesQuery.getMany();

      // Enrich devices with session counts if requested
      const enrichedDevices = await this.enrichDevicesData(devices, authId, query);

      // Calculate statistics
      const statistics = this.calculateDeviceStatistics(enrichedDevices);

      // Extract applied filters
      const filters = this.extractDeviceFilters(query);

      const duration = Date.now() - startTime;
      this.logger.log(`[GetUserDevices] Retrieved ${devices.length} devices for user ${authId} in ${duration}ms`);

      return {
        userId: user.id,
        userEmail: user.email,
        devices: enrichedDevices,
        statistics,
        filters,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[GetUserDevices] Failed to fetch devices for user ${authId} after ${duration}ms:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Build devices query with filters
   *
   * @private
   */
  private buildDevicesQuery(authId: string, query: UserDevicesQueryDto): SelectQueryBuilder<DeviceInfo> {
    const qb = this.deviceRepo
      .createQueryBuilder('device')
      .where('device.authId = :authId', { authId })
      .orderBy('device.lastActive', 'DESC', 'NULLS LAST')
      .addOrderBy('device.registeredAt', 'DESC');

    // Filter by trust status
    if (query.trustStatus) {
      if (query.trustStatus === DeviceTrustStatus.TRUSTED) {
        qb.andWhere('device.isTrusted = :isTrusted', { isTrusted: true });
      } else if (query.trustStatus === DeviceTrustStatus.UNTRUSTED) {
        qb.andWhere('device.isTrusted = :isTrusted', { isTrusted: false });
      }
      // DeviceTrustStatus.ALL - no additional filter
    }

    // Filter by device type
    if (query.deviceType && query.deviceType !== DeviceTypeFilter.ALL) {
      qb.andWhere('device.deviceType = :deviceType', {
        deviceType: query.deviceType,
      });
    }

    // Date range filters
    if (query.registeredAfter) {
      qb.andWhere('device.registeredAt >= :registeredAfter', {
        registeredAfter: new Date(query.registeredAfter),
      });
    }

    if (query.lastActiveAfter) {
      qb.andWhere('device.lastActive >= :lastActiveAfter', {
        lastActiveAfter: new Date(query.lastActiveAfter),
      });
    }

    return qb;
  }

  /**
   * Enrich devices with calculated fields and session counts
   *
   * @private
   */
  private async enrichDevicesData(
    devices: DeviceInfo[],
    authId: string,
    query: UserDevicesQueryDto,
  ): Promise<DeviceInspectionDto[]> {
    // Fetch session counts if requested
    const sessionCountsMap = new Map<string, { total: number; active: number }>();

    if (query.includeSessionCount !== false || query.includeActiveSessionCount !== false) {
      const deviceIds = devices.map((d) => d.id);

      if (deviceIds.length > 0) {
        // Get total session counts per device
        const totalCounts = await this.sessionRepo
          .createQueryBuilder('session')
          .select('session.deviceId', 'deviceId')
          .addSelect('COUNT(*)', 'count')
          .where('session.authId = :authId', { authId })
          .andWhere('session.deviceId IN (:...deviceIds)', { deviceIds })
          .groupBy('session.deviceId')
          .getRawMany();

        // Get active session counts per device
        const activeCounts = await this.sessionRepo
          .createQueryBuilder('session')
          .select('session.deviceId', 'deviceId')
          .addSelect('COUNT(*)', 'count')
          .where('session.authId = :authId', { authId })
          .andWhere('session.deviceId IN (:...deviceIds)', { deviceIds })
          .andWhere('session.revokedAt IS NULL')
          .groupBy('session.deviceId')
          .getRawMany();

        // Build lookup map
        totalCounts.forEach((row) => {
          sessionCountsMap.set(row.deviceId, {
            total: parseInt(row.count, 10),
            active: 0,
          });
        });

        activeCounts.forEach((row) => {
          const existing = sessionCountsMap.get(row.deviceId);
          if (existing) {
            existing.active = parseInt(row.count, 10);
          } else {
            sessionCountsMap.set(row.deviceId, {
              total: 0,
              active: parseInt(row.count, 10),
            });
          }
        });
      }
    }

    // Enrich each device
    return devices.map((device) => {
      const now = new Date();
      const daysSinceRegistration = Math.floor((now.getTime() - device.registeredAt.getTime()) / (1000 * 60 * 60 * 24));

      let daysSinceLastActive: number | null = null;
      if (device.lastActive) {
        daysSinceLastActive = Math.floor((now.getTime() - device.lastActive.getTime()) / (1000 * 60 * 60 * 24));
      }

      const sessionCounts = sessionCountsMap.get(device.id) || { total: 0, active: 0 };

      const enrichedDevice: DeviceInspectionDto = {
        id: device.id,
        userAgent: device.userAgent,
        ipAddress: device.ipAddress ?? null,
        deviceType: device.deviceType ?? null,
        os: device.os ?? null,
        appVersion: device.appVersion ?? null,
        deviceLabel: device.deviceLabel ?? null,
        isTrusted: device.isTrusted,
        registeredAt: device.registeredAt,
        lastActive: device.lastActive ?? null,
        daysSinceLastActive,
        daysSinceRegistration,
        isCurrentlyActive: sessionCounts.active > 0,
      };

      // Add session counts if requested
      if (query.includeSessionCount !== false) {
        enrichedDevice.totalSessions = sessionCounts.total;
      }
      if (query.includeActiveSessionCount !== false) {
        enrichedDevice.activeSessions = sessionCounts.active;
      }

      return enrichedDevice;
    });
  }

  /**
   * Calculate device statistics
   *
   * @private
   */
  private calculateDeviceStatistics(devices: DeviceInspectionDto[]): DeviceStatisticsDto {
    const trustedDevices = devices.filter((d) => d.isTrusted);
    const untrustedDevices = devices.filter((d) => !d.isTrusted);
    const activeDevices = devices.filter((d) => d.isCurrentlyActive);

    // Device type breakdown
    const deviceTypeBreakdown: Record<string, number> = {};
    devices.forEach((device) => {
      const type = device.deviceType || 'unknown';
      deviceTypeBreakdown[type] = (deviceTypeBreakdown[type] || 0) + 1;
    });

    // OS breakdown
    const osBreakdown: Record<string, number> = {};
    devices.forEach((device) => {
      const os = device.os || 'unknown';
      osBreakdown[os] = (osBreakdown[os] || 0) + 1;
    });

    // Find most recent and oldest devices
    const sortedByRegistration = [...devices].sort((a, b) => b.registeredAt.getTime() - a.registeredAt.getTime());
    const mostRecentDevice = sortedByRegistration[0]?.registeredAt || null;
    const oldestDevice = sortedByRegistration[sortedByRegistration.length - 1]?.registeredAt || null;

    // Find most recent activity
    const devicesWithActivity = devices.filter((d) => d.lastActive);
    const sortedByActivity = [...devicesWithActivity].sort((a, b) => {
      const aTime = a.lastActive?.getTime() || 0;
      const bTime = b.lastActive?.getTime() || 0;
      return bTime - aTime;
    });
    const mostRecentActivity = sortedByActivity[0]?.lastActive || null;

    // Calculate average days since activity
    let averageDaysSinceActivity: number | null = null;
    const devicesWithDays = devices.filter((d) => d.daysSinceLastActive !== null);
    if (devicesWithDays.length > 0) {
      const totalDays = devicesWithDays.reduce((sum, d) => sum + (d.daysSinceLastActive || 0), 0);
      averageDaysSinceActivity = Math.floor(totalDays / devicesWithDays.length);
    }

    return {
      totalDevices: devices.length,
      trustedDevices: trustedDevices.length,
      untrustedDevices: untrustedDevices.length,
      activeDevices: activeDevices.length,
      deviceTypeBreakdown,
      osBreakdown,
      mostRecentDevice,
      oldestDevice,
      mostRecentActivity,
      averageDaysSinceActivity,
    };
  }

  /**
   * Extract applied device filters
   *
   * @private
   */
  private extractDeviceFilters(query: UserDevicesQueryDto): Partial<UserDevicesQueryDto> {
    const filters: Partial<UserDevicesQueryDto> = {};

    if (query.trustStatus) filters.trustStatus = query.trustStatus;
    if (query.deviceType) filters.deviceType = query.deviceType;
    if (query.registeredAfter) filters.registeredAfter = query.registeredAfter;
    if (query.lastActiveAfter) filters.lastActiveAfter = query.lastActiveAfter;
    if (query.includeSessionCount !== undefined) filters.includeSessionCount = query.includeSessionCount;
    if (query.includeActiveSessionCount !== undefined)
      filters.includeActiveSessionCount = query.includeActiveSessionCount;

    return filters;
  }
}
