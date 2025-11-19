import {
  Controller,
  Get,
  Put,
  Patch,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
  Version,
  Logger,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiBody,
  ApiConsumes,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { OrganizationService } from './organization.service.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ResponseHandler } from '../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../common/dto/response.handler.js';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.interface.js';
import {
  OrganizationResponseDto,
  UpdateOrganizationDto,
  UpdateLogoResponseDto,
  GetLogoUrlResponseDto,
} from './dto/organization.dto.js';

/**
 * Organization Controller
 * @controller organizations
 * @version v1
 */
@Controller('organizations')
@ApiTags('Organizations')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
export class OrganizationController {
  private readonly logger = new Logger(OrganizationController.name);

  constructor(private readonly organizationService: OrganizationService) {}

  /**
   * Get current user's organization
   * @route GET /api/v1/organizations/me
   * @auth JWT Required
   * @returns Organization details or null
   */
  @Get('me')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get my organization',
    description:
      'Retrieves the organization owned by the authenticated user. ' +
      'Returns null if no organization is found. This endpoint is useful ' +
      'for getting organization details without knowing the organization ID.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Organization retrieved successfully or null if not found',
    type: OrganizationResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message: 'An error occurred while fetching your organization',
      },
    },
  })
  async getMyOrganization(
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<OrganizationResponseDto | null>> {
    this.logger.log(`[GET /me] Request from user: ${user.sub} (${user.email})`);

    const organization = await this.organizationService.getMyOrganization(user);

    if (!organization) {
      this.logger.debug(
        `[GET /me] No organization found for user: ${user.sub}`,
      );
      return ResponseHandler.success(null, {
        message: 'No organization found for this user',
        statusCode: HttpStatus.OK,
      });
    }

    this.logger.log(
      `[GET /me] Successfully returned organization ${organization.id} for user: ${user.sub}`,
    );

    return ResponseHandler.success(organization, {
      message: 'Organization retrieved successfully',
      statusCode: HttpStatus.OK,
    });
  }

  /**
   * Get organization by ID
   *
   * Retrieves detailed information about a specific organization by its UUID.
   *
   * Authorization:
   * - Users can only access organizations they own
   * - Admin users can access any organization
   *
   * @route GET /api/v1/organizations/:id
   * @auth JWT Required
   * @param id - Organization UUID (path parameter)
   * @returns Organization details
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {NotFoundException} If organization doesn't exist
   * @throws {ForbiddenException} If user doesn't have access
   */
  @Get(':id')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get organization by ID',
    description:
      'Retrieves detailed information about a specific organization by its UUID. ' +
      'Users can only access organizations they own unless they have admin privileges. ' +
      'Admin users can access any organization in the system.',
  })
  @ApiParam({
    name: 'id',
    description: 'Organization unique identifier (UUID v4)',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
    required: true,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Organization retrieved successfully',
    type: OrganizationResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Organization retrieved successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          authId: '123e4567-e89b-12d3-a456-426614174000',
          type: 'corporate',
          name: 'Acme Corporation',
          slug: 'acme-corporation',
          website: 'https://acme.com',
          sector: ['technology', 'education'],
          logo: 'https://cdn.example.com/logos/acme.png',
          phone: '+1234567890',
          contactEmail: 'contact@acme.com',
          address: '123 Business St, City, Country',
          metadata: { employeeCount: 500 },
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-15T10:30:00.000Z',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID format',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid organization ID format. Must be a valid UUID.',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'Forbidden - User does not have access to this organization',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'You do not have permission to access this organization',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Organization does not exist',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Organization with ID 550e8400-e29b-41d4-a716-446655440000 not found',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message: 'An error occurred while fetching organization details',
      },
    },
  })
  async getOrganizationById(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<OrganizationResponseDto>> {
    this.logger.log(
      `[GET /:id] Request for organization ${id} from user: ${user.sub} (${user.email}, role: ${user.role})`,
    );

    const organization = await this.organizationService.getOrganizationById(
      id,
      user,
    );

    this.logger.log(
      `[GET /:id] Successfully returned organization ${id} to user: ${user.sub}`,
    );

    return ResponseHandler.success(organization, {
      message: 'Organization retrieved successfully',
      statusCode: HttpStatus.OK,
    });
  }

  /**
   * Update organization details
   *
   * Updates organization information. Only the fields provided in the request
   * body will be updated (partial update). User must be the organization owner
   * or an admin.
   *
   * Features:
   * - Partial updates (only provided fields)
   * - Automatic slug generation if name is updated
   * - Comprehensive validation on all fields
   * - Duplicate detection (slug uniqueness)
   *
   * @route PUT /api/v1/organizations/:id
   * @auth JWT Required
   * @param id - Organization UUID (path parameter)
   * @param updateDto - Fields to update (request body)
   * @returns Updated organization details
   * @throws {BadRequestException} If validation fails or no fields provided
   * @throws {NotFoundException} If organization doesn't exist
   * @throws {ForbiddenException} If user doesn't have permission
   * @throws {ConflictException} If slug is already taken
   */
  @Put(':id')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update organization details',
    description:
      'Updates organization information with partial update support. ' +
      'Only provided fields will be updated. User must be the organization ' +
      'owner or have admin privileges. Slug is auto-generated from name if ' +
      'name is updated without explicit slug.',
  })
  @ApiParam({
    name: 'id',
    description: 'Organization unique identifier (UUID v4)',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
    required: true,
  })
  @ApiBody({
    type: UpdateOrganizationDto,
    description: 'Organization fields to update (all fields optional)',
    examples: {
      'Update name and website': {
        value: {
          name: 'Acme Corporation Ltd',
          website: 'https://newacme.com',
        },
      },
      'Update sectors': {
        value: {
          sector: ['technology', 'education', 'consulting'],
        },
      },
      'Update contact info': {
        value: {
          phone: '+1234567890',
          contactEmail: 'contact@acme.com',
          address: '456 New Address St, City, Country',
        },
      },
      'Update metadata': {
        value: {
          metadata: {
            employeeCount: 750,
            founded: 2020,
            stockSymbol: 'ACME',
          },
        },
      },
      'Full update': {
        value: {
          name: 'New Acme Corporation',
          type: 'corporate',
          website: 'https://newacme.com',
          sector: ['technology', 'finance'],
          logo: 'https://cdn.example.com/logos/new-acme.png',
          phone: '+1234567890',
          contactEmail: 'info@newacme.com',
          address: '789 Innovation Drive, Tech City, Country',
          metadata: {
            employeeCount: 1000,
            revenue: 50000000,
          },
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Organization updated successfully',
    type: OrganizationResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Organization updated successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          authId: '123e4567-e89b-12d3-a456-426614174000',
          type: 'corporate',
          name: 'Acme Corporation Ltd',
          slug: 'acme-corporation-ltd',
          website: 'https://newacme.com',
          sector: ['technology', 'education'],
          logo: 'https://cdn.example.com/logos/acme.png',
          phone: '+1234567890',
          contactEmail: 'contact@acme.com',
          address: '123 Business St, City, Country',
          metadata: { employeeCount: 500 },
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-10-18T10:30:00.000Z',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid data or validation failed',
    schema: {
      examples: {
        'No fields provided': {
          value: {
            success: false,
            statusCode: 400,
            message: 'At least one field must be provided for update',
          },
        },
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid organization ID format. Must be a valid UUID.',
          },
        },
        'Invalid email': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Contact email must be a valid email address',
          },
        },
        'Invalid URL': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Website must be a valid URL starting with http:// or https://',
          },
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
      },
    },
  })
  @ApiForbiddenResponse({
    description:
      'Forbidden - User does not have permission to update this organization',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'You do not have permission to update this organization',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Organization does not exist',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Organization with ID 550e8400-e29b-41d4-a716-446655440000 not found',
      },
    },
  })
  @ApiConflictResponse({
    description: 'Conflict - Slug is already taken',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Slug "acme-corporation" is already taken by another organization',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message: 'An error occurred while updating organization',
      },
    },
  })
  async updateOrganization(
    @Param('id') id: string,
    @Body() updateDto: UpdateOrganizationDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<OrganizationResponseDto>> {
    this.logger.log(
      `[PUT /:id] Update request for organization ${id} from user: ${user.sub} (${user.email}, role: ${user.role})`,
    );
    this.logger.debug(
      `[PUT /:id] Update fields: ${Object.keys(updateDto).join(', ')}`,
    );

    const organization = await this.organizationService.updateOrganization(
      id,
      updateDto,
      user,
    );

    this.logger.log(
      `[PUT /:id] Successfully updated organization ${id} by user: ${user.sub}`,
    );

    return ResponseHandler.success(organization, {
      message: 'Organization updated successfully',
      statusCode: HttpStatus.OK,
    });
  }

  /**
   * Update organization logo
   *
   * Uploads a new logo image for the organization to S3 and updates the
   * organization record. The old logo is automatically deleted from storage.
   *
   * Features:
   * - Multipart file upload (form-data)
   * - Automatic file validation (type, size)
   * - S3 storage with optimized caching
   * - Old logo cleanup
   * - Authorization checks
   *
   * Requirements:
   * - User must be organization owner or admin
   * - Logo must be an image file (JPEG, PNG, GIF, WebP, SVG)
   * - Maximum file size: 5 MB
   *
   * @route PATCH /api/v1/organizations/:id/logo
   * @auth JWT Required
   * @param id - Organization UUID (path parameter)
   * @param logoFile - Logo image file (multipart/form-data)
   * @returns Upload result with new logo URL and metadata
   * @throws {BadRequestException} If file validation fails
   * @throws {NotFoundException} If organization doesn't exist
   * @throws {ForbiddenException} If user doesn't have permission
   * @throws {InternalServerErrorException} For upload or storage errors
   */
  @Patch(':id/logo')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('logo'))
  @ApiOperation({
    summary: 'Update organization logo',
    description:
      'Uploads a new logo image for the organization. The logo is stored in S3 ' +
      'with optimized caching and the old logo is automatically deleted. ' +
      'Only organization owners and admins can update logos. ' +
      '\n\n**File Requirements:**\n' +
      '- Format: JPEG, PNG, GIF, WebP, or SVG\n' +
      '- Maximum size: 5 MB\n' +
      '- Recommended dimensions: 400x400px (square) or 800x200px (horizontal)\n' +
      '\n**Upload Method:**\n' +
      '- Use multipart/form-data with field name "logo"',
  })
  @ApiConsumes('multipart/form-data')
  @ApiParam({
    name: 'id',
    description: 'Organization unique identifier (UUID v4)',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
    required: true,
  })
  @ApiBody({
    description: 'Logo image file upload',
    required: true,
    schema: {
      type: 'object',
      required: ['logo'],
      properties: {
        logo: {
          type: 'string',
          format: 'binary',
          description:
            'Logo image file (JPEG, PNG, GIF, WebP, SVG). Maximum 5 MB.',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Logo uploaded successfully',
    type: UpdateLogoResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Organization logo updated successfully',
        data: {
          key: 'organization-logos/550e8400-e29b-41d4-a716-446655440000.png',
          logoUrl:
            'https://bucket.s3.region.amazonaws.com/organization-logos/550e8400.png',
          fileSize: 245678,
          contentType: 'image/png',
          uploadedAt: '2024-10-18T12:00:00.000Z',
          etag: '"33a64df551425fcc55e4d42a148795d9f25f89d4"',
        },
        metadata: {
          path: '/api/v1/organizations/550e8400-e29b-41d4-a716-446655440000/logo',
          timestamp: '2024-10-18T12:00:00.474Z',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid file or validation failed',
    schema: {
      examples: {
        'No file provided': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Logo file is required',
          },
        },
        'Invalid file type': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Invalid file type. Logo must be an image (JPEG, PNG, GIF, WebP, or SVG)',
          },
        },
        'File too large': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Logo file size must not exceed 5 MB. Current size: 7.34 MB',
          },
        },
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid organization ID format. Must be a valid UUID.',
          },
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
      },
    },
  })
  @ApiForbiddenResponse({
    description:
      'Forbidden - User does not have permission to update this organization logo',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'You do not have permission to update this organization logo',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Organization does not exist',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Organization with ID 550e8400-e29b-41d4-a716-446655440000 not found',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error - Upload or storage failure',
    schema: {
      examples: {
        'S3 upload failed': {
          value: {
            success: false,
            statusCode: 500,
            message:
              'Failed to upload logo to storage. Please try again later.',
          },
        },
        'Database update failed': {
          value: {
            success: false,
            statusCode: 500,
            message: 'Failed to update organization record. Please try again.',
          },
        },
        'Unexpected error': {
          value: {
            success: false,
            statusCode: 500,
            message:
              'An unexpected error occurred while updating the logo. Please try again later.',
          },
        },
      },
    },
  })
  async updateLogo(
    @Param('id') id: string,
    @UploadedFile() logoFile: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<UpdateLogoResponseDto>> {
    this.logger.log(
      `[PATCH /:id/logo] Logo upload request for organization ${id} from user: ${user.sub} (${user.email}, role: ${user.role})`,
    );

    if (logoFile) {
      this.logger.debug(
        `[PATCH /:id/logo] File details - Name: ${logoFile.originalname}, Size: ${logoFile.size} bytes, Type: ${logoFile.mimetype}`,
      );
    }

    const result = await this.organizationService.updateLogo(
      id,
      logoFile,
      user,
    );

    this.logger.log(
      `[PATCH /:id/logo] Logo updated successfully for organization ${id}. New key: ${result.key}`,
    );

    return ResponseHandler.success(result, {
      message: 'Organization logo updated successfully',
      statusCode: HttpStatus.OK,
    });
  }

  /**
   * Get organization logo URL
   *
   * Generates a signed URL for viewing the organization logo.
   * The signed URL is valid for 1 hour and provides secure access
   * to the logo stored in S3.
   *
   * Use this endpoint to get a viewable URL for displaying the logo
   * in your application.
   *
   * @route GET /api/v1/organizations/:id/logo
   * @auth JWT Required
   * @param id - Organization UUID (path parameter)
   * @returns Signed URL with expiration time
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {NotFoundException} If organization doesn't exist or has no logo
   * @throws {ForbiddenException} If user doesn't have permission
   */
  @Get(':id/logo')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get organization logo URL',
    description:
      'Generates a signed URL for viewing the organization logo. ' +
      'The URL is valid for 1 hour and provides secure access to the S3 object. ' +
      'Use this URL to display the logo in your frontend application. ' +
      '\n\n**Security:**\n' +
      '- Only organization owners and admins can access the logo\n' +
      '- URL expires after 1 hour for security\n' +
      '- Generates new signed URL on each request',
  })
  @ApiParam({
    name: 'id',
    description: 'Organization unique identifier (UUID v4)',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
    required: true,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Logo URL generated successfully',
    type: GetLogoUrlResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Logo URL retrieved successfully',
        data: {
          url: 'https://bucket.s3.region.amazonaws.com/organization-logos/550e8400.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=...',
          expiresAt: '2024-10-18T13:00:00.000Z',
          key: 'organization-logos/550e8400-e29b-41d4-a716-446655440000.png',
        },
        metadata: {
          path: '/api/v1/organizations/550e8400-e29b-41d4-a716-446655440000/logo',
          timestamp: '2024-10-18T12:00:00.474Z',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID format',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid organization ID format. Must be a valid UUID.',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
      },
    },
  })
  @ApiForbiddenResponse({
    description:
      'Forbidden - User does not have permission to access this organization logo',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'You do not have permission to access this organization logo',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Organization or logo does not exist',
    schema: {
      examples: {
        'Organization not found': {
          value: {
            success: false,
            statusCode: 404,
            message:
              'Organization with ID 550e8400-e29b-41d4-a716-446655440000 not found',
          },
        },
        'Logo not found': {
          value: {
            success: false,
            statusCode: 404,
            message: 'This organization does not have a logo',
          },
        },
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error - Failed to generate URL',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An error occurred while generating logo URL. Please try again later.',
      },
    },
  })
  async getLogoUrl(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<GetLogoUrlResponseDto>> {
    this.logger.log(
      `[GET /:id/logo] Logo URL request for organization ${id} from user: ${user.sub} (${user.email}, role: ${user.role})`,
    );

    const result = await this.organizationService.getLogoUrl(id, user);

    this.logger.log(
      `[GET /:id/logo] Logo URL generated successfully for organization ${id}. Expires at: ${result.expiresAt.toISOString()}`,
    );

    return ResponseHandler.success(result, {
      message: 'Logo URL retrieved successfully',
      statusCode: HttpStatus.OK,
    });
  }
}
