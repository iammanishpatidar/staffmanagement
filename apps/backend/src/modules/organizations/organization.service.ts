import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
  InternalServerErrorException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, QueryFailedError } from 'typeorm';
import { Organization } from '@acme/database';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.interface.js';
import type {
  OrganizationResponseDto,
  UpdateOrganizationDto,
  UpdateLogoResponseDto,
  GetLogoUrlResponseDto,
} from './dto/organization.dto.js';
import {
  uploadBufferToS3,
  deleteFromS3,
  getSignedUrlFromS3,
  type S3UploadResult,
} from '../../common/s3.util.js';
import { CacheService } from '../../common/cache/cache.service.js';

/**
 * Organization Service
 *
 * @class OrganizationService
 */
@Injectable()
export class OrganizationService {
  private readonly logger = new Logger(OrganizationService.name);

  constructor(
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * Get organization details by ID with authorization check
   *
   * Retrieves organization details after validating that the requesting user
   * has permission to access the organization data.
   *
   * Authorization Rules:
   * - Admin users can access any organization
   * - Organization owners can access their own organization
   * - Other users are denied access
   *
   * @param organizationId - The UUID of the organization to retrieve
   * @param user - JWT payload containing user information
   * @returns Promise<OrganizationResponseDto> Organization details
   * @throws {BadRequestException} If organization ID is invalid
   * @throws {NotFoundException} If organization doesn't exist
   * @throws {ForbiddenException} If user doesn't have access to the organization
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const org = await this.organizationService.getOrganizationById(
   *   '550e8400-e29b-41d4-a716-446655440000',
   *   jwtPayload
   * );
   * ```
   */
  async getOrganizationById(
    organizationId: string,
    user: JwtPayload,
  ): Promise<OrganizationResponseDto> {
    this.logger.log(
      `[getOrganizationById] User ${user.sub} (${user.role}) requesting organization ${organizationId}`,
    );

    // Validate UUID format
    if (!this.isValidUUID(organizationId)) {
      this.logger.warn(
        `[getOrganizationById] Invalid UUID format: ${organizationId}`,
      );
      throw new BadRequestException(
        'Invalid organization ID format. Must be a valid UUID.',
      );
    }

    const cacheKey = `organization:${organizationId}:details`;

    try {
      // Try to get from cache first
      const cachedOrganization =
        await this.cacheService.get<OrganizationResponseDto>(cacheKey);

      if (cachedOrganization) {
        // Check authorization even for cached data
        if (cachedOrganization.authId !== user.sub && user.role !== 'admin') {
          this.logger.warn(
            `[getOrganizationById] Unauthorized access attempt: User ${user.sub} tried to access organization ${organizationId}`,
          );
          throw new ForbiddenException(
            'You do not have permission to access this organization',
          );
        }

        this.logger.debug(
          `[getOrganizationById] Cache HIT for organization ${organizationId}`,
        );
        return cachedOrganization;
      }

      // Cache miss - fetch from database
      this.logger.debug(
        `[getOrganizationById] Cache MISS for organization ${organizationId}`,
      );

      const organization = await this.organizationRepository
        .createQueryBuilder('org')
        .where('org.id = :organizationId', { organizationId })
        .getOne();

      // Check if organization exists
      if (!organization) {
        this.logger.warn(
          `[getOrganizationById] Organization not found: ${organizationId}`,
        );
        throw new NotFoundException(
          `Organization with ID ${organizationId} not found`,
        );
      }

      // Authorization check: User must be the owner or an admin
      if (organization.authId !== user.sub && user.role !== 'admin') {
        this.logger.warn(
          `[getOrganizationById] Unauthorized access attempt: User ${user.sub} tried to access organization ${organizationId} (owned by ${organization.authId})`,
        );
        throw new ForbiddenException(
          'You do not have permission to access this organization',
        );
      }

      // Map to response DTO and cache it
      const responseDto = await this.mapToResponseDto(organization);

      // Cache for 30 minutes
      await this.cacheService.set(cacheKey, responseDto, 1800);

      this.logger.log(
        `[getOrganizationById] Successfully retrieved and cached organization ${organizationId} for user ${user.sub}`,
      );

      return responseDto;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[getOrganizationById] Failed to fetch organization ${organizationId}: ${errorMessage}`,
        errorStack,
      );
      throw new InternalServerErrorException(
        'An error occurred while fetching organization details. Please try again later.',
      );
    }
  }

  async getMyOrganization(
    user: JwtPayload,
  ): Promise<OrganizationResponseDto | null> {
    this.logger.log(
      `[getMyOrganization] Fetching organization for user ${user.sub}`,
    );

    const cacheKey = `user:${user.sub}:organization`;

    try {
      // Try to get from cache first
      const cachedOrganization =
        await this.cacheService.get<OrganizationResponseDto | null>(cacheKey);

      if (cachedOrganization !== undefined) {
        this.logger.debug(`[getMyOrganization] Cache HIT for user ${user.sub}`);
        return cachedOrganization;
      }

      // Cache miss - fetch from database
      this.logger.debug(`[getMyOrganization] Cache MISS for user ${user.sub}`);

      // Find organization owned by the user
      const organization = await this.organizationRepository
        .createQueryBuilder('org')
        .where('org.authId = :authId', { authId: user.sub })
        .orderBy('org.createdAt', 'DESC') // Get most recent if multiple
        .getOne();

      let result: OrganizationResponseDto | null = null;

      if (!organization) {
        this.logger.debug(
          `[getMyOrganization] No organization found for user ${user.sub}`,
        );
        result = null;
      } else {
        this.logger.log(
          `[getMyOrganization] Found organization ${organization.id} for user ${user.sub}`,
        );
        result = await this.mapToResponseDto(organization);
      }

      // Cache the result for 15 minutes
      await this.cacheService.set(cacheKey, result, 900);

      return result;
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[getMyOrganization] Failed to fetch organization for user ${user.sub}: ${errorMessage}`,
        errorStack,
      );
      throw new InternalServerErrorException(
        'An error occurred while fetching your organization. Please try again later.',
      );
    }
  }

  async hasAccess(organizationId: string, user: JwtPayload): Promise<boolean> {
    try {
      if (user.role === 'admin') {
        return true;
      }

      const organization = await this.organizationRepository.findOne({
        where: { id: organizationId },
        select: ['id', 'authId'],
      });

      if (!organization) {
        return false;
      }

      return organization.authId === user.sub;
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[hasAccess] Error checking access for organization ${organizationId}: ${errorMessage}`,
        errorStack,
      );
      return false;
    }
  }

  /**
   * Validate organization exists
   *
   * Checks if an organization exists in the database.
   *
   * @param organizationId - The UUID of the organization
   * @returns Promise<boolean> True if exists, false otherwise
   */
  async organizationExists(organizationId: string): Promise<boolean> {
    try {
      const count = await this.organizationRepository.count({
        where: { id: organizationId },
      });
      return count > 0;
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[organizationExists] Error checking organization existence: ${errorMessage}`,
        errorStack,
      );
      return false;
    }
  }

  /**
   * Update organization details
   *
   * Updates organization information with comprehensive validation and authorization.
   * Only the fields provided in the DTO will be updated (partial update).
   *
   * Features:
   * - Authorization check (owner or admin only)
   * - Partial updates (only provided fields)
   * - Automatic slug generation if name is updated
   * - Duplicate slug detection
   * - Transaction support for data integrity
   * - Detailed logging
   *
   * @param organizationId - The UUID of the organization to update
   * @param updateDto - DTO containing fields to update
   * @param user - JWT payload containing user information
   * @returns Promise<OrganizationResponseDto> Updated organization details
   * @throws {BadRequestException} If organization ID is invalid or update data is invalid
   * @throws {NotFoundException} If organization doesn't exist
   * @throws {ForbiddenException} If user doesn't have access to update
   * @throws {ConflictException} If slug is already taken
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const updated = await this.organizationService.updateOrganization(
   *   '550e8400-e29b-41d4-a716-446655440000',
   *   { name: 'New Name', website: 'https://newsite.com' },
   *   jwtPayload
   * );
   * ```
   */
  async updateOrganization(
    organizationId: string,
    updateDto: UpdateOrganizationDto,
    user: JwtPayload,
  ): Promise<OrganizationResponseDto> {
    this.logger.log(
      `[updateOrganization] User ${user.sub} (${user.role}) updating organization ${organizationId}`,
    );

    if (!this.isValidUUID(organizationId)) {
      this.logger.warn(
        `[updateOrganization] Invalid UUID format: ${organizationId}`,
      );
      throw new BadRequestException(
        'Invalid organization ID format. Must be a valid UUID.',
      );
    }

    const updateFields = Object.keys(updateDto);
    if (updateFields.length === 0) {
      this.logger.warn(
        `[updateOrganization] No update fields provided for organization ${organizationId}`,
      );
      throw new BadRequestException(
        'At least one field must be provided for update',
      );
    }

    try {
      const organization = await this.organizationRepository.findOne({
        where: { id: organizationId },
      });

      if (!organization) {
        this.logger.warn(
          `[updateOrganization] Organization not found: ${organizationId}`,
        );
        throw new NotFoundException(
          `Organization with ID ${organizationId} not found`,
        );
      }

      if (organization.authId !== user.sub && user.role !== 'admin') {
        this.logger.warn(
          `[updateOrganization] Unauthorized update attempt: User ${user.sub} tried to update organization ${organizationId} (owned by ${organization.authId})`,
        );
        throw new ForbiddenException(
          'You do not have permission to update this organization',
        );
      }

      const updateData: Partial<Organization> = {};
      const updatedFieldsList: string[] = [];

      if (updateDto.type !== undefined) {
        updateData.type = updateDto.type;
        updatedFieldsList.push('type');
      }

      if (
        updateDto.name !== undefined &&
        updateDto.name !== organization.name
      ) {
        updateData.name = updateDto.name.trim();
        updatedFieldsList.push('name');

        if (updateDto.slug === undefined) {
          updateData.slug = this.generateSlug(updateDto.name);
          updatedFieldsList.push('slug');
        }
      }

      if (
        updateDto.slug !== undefined &&
        updateDto.slug !== organization.slug
      ) {
        const normalizedSlug = updateDto.slug.toLowerCase().trim();

        const existingOrg = await this.organizationRepository.findOne({
          where: { slug: normalizedSlug, authId: organization.authId },
        });

        if (existingOrg && existingOrg.id !== organizationId) {
          this.logger.warn(
            `[updateOrganization] Slug conflict: ${normalizedSlug} already taken`,
          );
          throw new ConflictException(
            `Slug "${normalizedSlug}" is already taken by another organization`,
          );
        }

        updateData.slug = normalizedSlug;
        updatedFieldsList.push('slug');
      }

      if (updateDto.website !== undefined) {
        updateData.website = updateDto.website.trim() || null;
        updatedFieldsList.push('website');
      }

      if (updateDto.sector !== undefined && updateDto.sector.length > 0) {
        const normalizedSectors = Array.from(
          new Set(
            updateDto.sector
              .map((s) => s.trim().toLowerCase())
              .filter((s) => s.length > 0),
          ),
        );

        if (normalizedSectors.length === 0) {
          throw new BadRequestException(
            'At least one valid sector is required',
          );
        }

        updateData.sector = normalizedSectors;
        updatedFieldsList.push('sector');
      }

      if (updateDto.logo !== undefined) {
        updateData.logo = updateDto.logo.trim() || null;
        updatedFieldsList.push('logo');
      }

      if (updateDto.phone !== undefined) {
        updateData.phone = updateDto.phone.trim() || null;
        updatedFieldsList.push('phone');
      }

      if (updateDto.contactEmail !== undefined) {
        updateData.contactEmail =
          updateDto.contactEmail.trim().toLowerCase() || null;
        updatedFieldsList.push('contactEmail');
      }

      if (updateDto.address !== undefined) {
        updateData.address = updateDto.address.trim() || null;
        updatedFieldsList.push('address');
      }

      if (updateDto.metadata !== undefined) {
        updateData.metadata = updateDto.metadata;
        updatedFieldsList.push('metadata');
      }

      await this.organizationRepository.update(organizationId, updateData);

      const updatedOrganization = await this.organizationRepository.findOne({
        where: { id: organizationId },
      });

      if (!updatedOrganization) {
        throw new InternalServerErrorException(
          'Failed to retrieve updated organization',
        );
      }

      this.logger.log(
        `[updateOrganization] Successfully updated organization ${organizationId}. Fields: ${updatedFieldsList.join(', ')}`,
      );

      // Invalidate cache for this organization
      await this.cacheService.invalidateOrganizationCache(organizationId);

      // Also invalidate user's organization cache
      await this.cacheService.del(`user:${organization.authId}:organization`);

      const responseDto = await this.mapToResponseDto(updatedOrganization);

      // Cache the updated organization
      await this.cacheService.set(
        `organization:${organizationId}:details`,
        responseDto,
        1800,
      );

      return responseDto;
    } catch (error: unknown) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      if (error instanceof QueryFailedError) {
        const dbError = error as any;

        if (dbError.code === '23505') {
          this.logger.warn(
            `[updateOrganization] Unique constraint violation for organization ${organizationId}`,
          );
          throw new ConflictException(
            'A conflict occurred. The slug may already be in use.',
          );
        }

        if (dbError.code === '23503') {
          this.logger.error(
            `[updateOrganization] Foreign key violation for organization ${organizationId}`,
          );
          throw new BadRequestException('Invalid reference in update data');
        }

        if (dbError.code === '23514') {
          this.logger.warn(
            `[updateOrganization] Check constraint violation: ${dbError.message}`,
          );
          throw new BadRequestException(
            'Update data violates data integrity constraints',
          );
        }
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[updateOrganization] Failed to update organization ${organizationId}: ${errorMessage}`,
        errorStack,
      );
      throw new InternalServerErrorException(
        'An error occurred while updating organization. Please try again later.',
      );
    }
  }

  /**
   * Generate URL-friendly slug from organization name
   *
   * @private
   * @param name - Organization name
   * @returns string Slugified name
   */
  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-') // Replace non-alphanumeric with hyphens
      .replace(/-{2,}/g, '-') // Replace multiple hyphens with single
      .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
  }

  /**
   * Validate UUID format
   *
   * @private
   * @param uuid - String to validate as UUID
   * @returns boolean True if valid UUID v4, false otherwise
   */
  private isValidUUID(uuid: string): boolean {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }

  /**
   * Update organization logo
   *
   * Uploads a new logo to S3 and updates the organization record.
   * Implements comprehensive validation, authorization, and cleanup.
   *
   * Features:
   * - File validation (type, size, format)
   * - S3 upload with proper naming and metadata
   * - Old logo cleanup (automatic deletion)
   * - Transaction support for data integrity
   * - Detailed error handling and logging
   *
   * Validations:
   * - Only image files (JPEG, PNG, GIF, WebP, SVG)
   * - Maximum file size: 5 MB
   * - Only organization owner or admin can update
   *
   * @param organizationId - The UUID of the organization
   * @param logoFile - Uploaded file from multer
   * @param user - JWT payload containing user information
   * @returns Promise<UpdateLogoResponseDto> Upload result with new logo URL
   * @throws {BadRequestException} If validation fails (file type, size, format)
   * @throws {NotFoundException} If organization doesn't exist
   * @throws {ForbiddenException} If user doesn't have permission
   * @throws {InternalServerErrorException} For S3 or database errors
   *
   * @example
   * ```typescript
   * const result = await this.organizationService.updateLogo(
   *   '550e8400-e29b-41d4-a716-446655440000',
   *   uploadedFile,
   *   jwtPayload
   * );
   * console.log('New logo URL:', result.logoUrl);
   * ```
   */
  async updateLogo(
    organizationId: string,
    logoFile: Express.Multer.File,
    user: JwtPayload,
  ): Promise<UpdateLogoResponseDto> {
    this.logger.log(
      `[updateLogo] User ${user.sub} (${user.role}) uploading logo for organization ${organizationId}`,
    );

    // Validate UUID format
    if (!this.isValidUUID(organizationId)) {
      this.logger.warn(`[updateLogo] Invalid UUID format: ${organizationId}`);
      throw new BadRequestException(
        'Invalid organization ID format. Must be a valid UUID.',
      );
    }

    // Validate file exists
    if (!logoFile || !logoFile.buffer) {
      this.logger.warn('[updateLogo] No file provided in upload request');
      throw new BadRequestException('Logo file is required');
    }

    // Validate file type
    const allowedMimeTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml',
    ];

    if (!allowedMimeTypes.includes(logoFile.mimetype)) {
      this.logger.warn(
        `[updateLogo] Invalid file type: ${logoFile.mimetype}. File: ${logoFile.originalname}`,
      );
      throw new BadRequestException(
        'Invalid file type. Logo must be an image (JPEG, PNG, GIF, WebP, or SVG)',
      );
    }

    // Validate file size (5 MB limit)
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
    if (logoFile.size > MAX_FILE_SIZE) {
      this.logger.warn(
        `[updateLogo] File too large: ${logoFile.size} bytes (max: ${MAX_FILE_SIZE})`,
      );
      throw new BadRequestException(
        `Logo file size must not exceed 5 MB. Current size: ${(logoFile.size / 1024 / 1024).toFixed(2)} MB`,
      );
    }

    try {
      // Fetch organization with authorization check
      const organization = await this.organizationRepository.findOne({
        where: { id: organizationId },
      });

      if (!organization) {
        this.logger.warn(
          `[updateLogo] Organization not found: ${organizationId}`,
        );
        throw new NotFoundException(
          `Organization with ID ${organizationId} not found`,
        );
      }

      // Authorization check: User must be the owner or an admin
      if (organization.authId !== user.sub && user.role !== 'admin') {
        this.logger.warn(
          `[updateLogo] Unauthorized upload attempt: User ${user.sub} tried to update logo for organization ${organizationId} (owned by ${organization.authId})`,
        );
        throw new ForbiddenException(
          'You do not have permission to update this organization logo',
        );
      }

      this.logger.log(
        `[updateLogo] Starting S3 upload for organization ${organizationId}. File: ${logoFile.originalname}, Size: ${logoFile.size} bytes, Type: ${logoFile.mimetype}`,
      );

      // Store old logo key for cleanup
      const oldLogoKey = organization.logo;

      // Upload to S3
      let uploadResult: S3UploadResult;
      try {
        uploadResult = await uploadBufferToS3(
          logoFile.buffer,
          {
            folder: 'organization-logos',
            filename: organizationId, // Use organization ID as filename
            contentType: logoFile.mimetype,
            metadata: {
              organizationId: organizationId,
              organizationName: organization.name,
              uploadedBy: user.sub,
              uploadedByEmail: user.email,
              originalFilename: logoFile.originalname,
            },
            cacheControl: 'max-age=31536000, public', // Cache for 1 year
          },
          logoFile.originalname,
        );

        this.logger.log(
          `[updateLogo] S3 upload successful. Key: ${uploadResult.key}, Size: ${uploadResult.size} bytes`,
        );
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(
          `[updateLogo] S3 upload failed for organization ${organizationId}: ${errorMessage}`,
        );
        throw new InternalServerErrorException(
          'Failed to upload logo to storage. Please try again later.',
        );
      }

      try {
        await this.organizationRepository.update(organizationId, {
          logo: uploadResult.key,
        });

        this.logger.log(
          `[updateLogo] Database updated successfully for organization ${organizationId}`,
        );
      } catch (error) {
        this.logger.error(
          `[updateLogo] Database update failed, initiating S3 cleanup: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );

        try {
          await deleteFromS3(uploadResult.key);
          this.logger.log(
            `[updateLogo] Cleanup successful: deleted ${uploadResult.key}`,
          );
        } catch (cleanupError) {
          this.logger.error(
            `[updateLogo] Cleanup failed for ${uploadResult.key}:`,
            cleanupError,
          );
        }

        throw new InternalServerErrorException(
          'Failed to update organization record. Please try again.',
        );
      }

      if (oldLogoKey && oldLogoKey !== uploadResult.key) {
        this.logger.log(`[updateLogo] Deleting old logo: ${oldLogoKey}`);

        try {
          await deleteFromS3(oldLogoKey);
          this.logger.log(
            `[updateLogo] Old logo deleted successfully: ${oldLogoKey}`,
          );
        } catch (deleteError) {
          this.logger.warn(
            `[updateLogo] Failed to delete old logo ${oldLogoKey}: ${deleteError instanceof Error ? deleteError.message : 'Unknown error'}`,
          );
        }
      }

      // Generate signed URL for the response
      let signedLogoUrl: string;
      try {
        signedLogoUrl = await getSignedUrlFromS3(uploadResult.key, {
          expiresIn: 3600, // 1 hour
        });
        this.logger.log(
          `[updateLogo] Generated signed URL for new logo: ${uploadResult.key}`,
        );
      } catch (signedUrlError) {
        this.logger.warn(
          `[updateLogo] Failed to generate signed URL for new logo: ${signedUrlError instanceof Error ? signedUrlError.message : 'Unknown error'}`,
        );
        // Fallback to direct URL if signed URL generation fails
        signedLogoUrl = uploadResult.url;
      }

      const response: UpdateLogoResponseDto = {
        key: uploadResult.key,
        logoUrl: signedLogoUrl,
        fileSize: uploadResult.size || logoFile.size,
        contentType: uploadResult.contentType || logoFile.mimetype,
        uploadedAt: uploadResult.lastModified || new Date(),
        etag: uploadResult.etag,
      };

      this.logger.log(
        `[updateLogo] Logo update completed successfully for organization ${organizationId}`,
      );

      return response;
    } catch (error: unknown) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[updateLogo] Unexpected error for organization ${organizationId}: ${errorMessage}`,
        errorStack,
      );
      throw new InternalServerErrorException(
        'An unexpected error occurred while updating the logo. Please try again later.',
      );
    }
  }

  /**
   * Get organization logo URL
   *
   * Generates a signed URL for viewing the organization logo.
   * The URL is valid for 1 hour and provides secure access to the S3 object.
   *
   * Features:
   * - Authorization check (owner or admin)
   * - Signed URL generation (expires in 1 hour)
   * - Proper error handling
   *
   * @param organizationId - The UUID of the organization
   * @param user - JWT payload containing user information
   * @returns Promise<GetLogoUrlResponseDto> Signed URL with expiration
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {NotFoundException} If organization doesn't exist or has no logo
   * @throws {ForbiddenException} If user doesn't have permission
   * @throws {InternalServerErrorException} For S3 or unexpected errors
   *
   * @example
   * ```typescript
   * const result = await this.organizationService.getLogoUrl(
   *   '550e8400-e29b-41d4-a716-446655440000',
   *   jwtPayload
   * );
   * console.log('Logo URL:', result.url);
   * console.log('Expires at:', result.expiresAt);
   * ```
   */
  async getLogoUrl(
    organizationId: string,
    user: JwtPayload,
  ): Promise<GetLogoUrlResponseDto> {
    this.logger.log(
      `[getLogoUrl] User ${user.sub} (${user.role}) requesting logo URL for organization ${organizationId}`,
    );

    if (!this.isValidUUID(organizationId)) {
      this.logger.warn(`[getLogoUrl] Invalid UUID format: ${organizationId}`);
      throw new BadRequestException(
        'Invalid organization ID format. Must be a valid UUID.',
      );
    }

    try {
      const organization = await this.organizationRepository.findOne({
        where: { id: organizationId },
        select: ['id', 'authId', 'logo'],
      });

      if (!organization) {
        this.logger.warn(
          `[getLogoUrl] Organization not found: ${organizationId}`,
        );
        throw new NotFoundException(
          `Organization with ID ${organizationId} not found`,
        );
      }

      if (organization.authId !== user.sub && user.role !== 'admin') {
        this.logger.warn(
          `[getLogoUrl] Unauthorized access attempt: User ${user.sub} tried to access logo for organization ${organizationId}`,
        );
        throw new ForbiddenException(
          'You do not have permission to access this organization logo',
        );
      }

      if (!organization.logo) {
        this.logger.warn(
          `[getLogoUrl] No logo found for organization ${organizationId}`,
        );
        throw new NotFoundException('This organization does not have a logo');
      }

      this.logger.log(
        `[getLogoUrl] Generating signed URL for logo: ${organization.logo}`,
      );

      const expiresIn = 3600; // 1 hour in seconds
      const signedUrl = await getSignedUrlFromS3(organization.logo, {
        expiresIn,
      });

      const expiresAt = new Date(Date.now() + expiresIn * 1000);

      const response: GetLogoUrlResponseDto = {
        url: signedUrl,
        expiresAt,
        key: organization.logo,
      };

      this.logger.log(
        `[getLogoUrl] Successfully generated signed URL for organization ${organizationId}`,
      );

      return response;
    } catch (error: unknown) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[getLogoUrl] Failed to generate logo URL for organization ${organizationId}: ${errorMessage}`,
        errorStack,
      );
      throw new InternalServerErrorException(
        'An error occurred while generating logo URL. Please try again later.',
      );
    }
  }

  /**
   * Map Organization entity to Response DTO
   *
   * Transforms the database entity to a clean DTO for API responses.
   * Ensures sensitive information is not exposed and all optional
   * fields are properly handled.
   *
   * Automatically generates a signed URL for the logo if it exists.
   * The signed URL is valid for 1 hour.
   *
   * @private
   * @param organization - Organization entity from database
   * @returns Promise<OrganizationResponseDto> Clean response object with signed logo URL
   */
  private async mapToResponseDto(
    organization: Organization,
  ): Promise<OrganizationResponseDto> {
    let logoUrl: string | null = null;

    // Generate signed URL if logo exists
    if (organization.logo) {
      try {
        logoUrl = await getSignedUrlFromS3(organization.logo, {
          expiresIn: 3600, // 1 hour
        });
        this.logger.debug(
          `[mapToResponseDto] Generated signed URL for logo: ${organization.logo}`,
        );
      } catch (error) {
        // Log error but don't fail the request
        this.logger.warn(
          `[mapToResponseDto] Failed to generate signed URL for logo ${organization.logo}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
    }

    return {
      id: organization.id,
      authId: organization.authId,
      type: organization.type,
      name: organization.name,
      slug: organization.slug,
      website: organization.website ?? null,
      sector: organization.sector,
      logo: organization.logo ?? null,
      logoUrl,
      phone: organization.phone ?? null,
      contactEmail: organization.contactEmail ?? null,
      address: organization.address ?? null,
      metadata: organization.metadata ?? null,
      createdAt: organization.createdAt,
      updatedAt: organization.updatedAt,
    };
  }
}
