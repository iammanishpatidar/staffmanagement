import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsString,
  MaxLength,
  MinLength,
  IsUrl,
  IsArray,
  IsEmail,
  Matches,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';
import { OrganizationType } from '@acme/database';

/**
 * Response DTO for organization details
 *
 * Represents the complete organization data returned by the API.
 * All sensitive fields are excluded from this DTO.
 */
export class OrganizationResponseDto {
  @ApiProperty({
    description: 'Organization unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({
    description: 'Organization owner auth ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
    format: 'uuid',
  })
  authId!: string;

  @ApiProperty({
    description: 'Organization type',
    enum: OrganizationType,
    example: OrganizationType.CORPORATE,
    enumName: 'OrganizationType',
  })
  type!: OrganizationType;

  @ApiProperty({
    description: 'Organization name',
    example: 'Acme Corporation',
    maxLength: 200,
  })
  name!: string;

  @ApiProperty({
    description: 'Organization slug (URL-friendly identifier)',
    example: 'acme-corporation',
    maxLength: 200,
  })
  slug!: string;

  @ApiPropertyOptional({
    description: 'Organization website URL',
    example: 'https://acme.com',
    nullable: true,
  })
  website?: string | null;

  @ApiProperty({
    description: 'Business sectors the organization operates in',
    type: [String],
    example: ['technology', 'education'],
    isArray: true,
  })
  sector!: string[];

  @ApiPropertyOptional({
    description: 'S3 key for the organization logo (null if not set)',
    example: 'organization-logos/550e8400-e29b-41d4-a716-446655440000.png',
    nullable: true,
  })
  logo?: string | null;

  @ApiPropertyOptional({
    description:
      'Signed URL for viewing the logo (valid for 1 hour, null if no logo). Automatically generated when fetching organization data.',
    example:
      'https://bucket.s3.region.amazonaws.com/organization-logos/550e8400.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=...',
    nullable: true,
  })
  logoUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Contact phone number',
    example: '+1234567890',
    pattern: '^\\+?[0-9]{10,15}$',
    nullable: true,
  })
  phone?: string | null;

  @ApiPropertyOptional({
    description: 'Contact email address',
    example: 'contact@acme.com',
    format: 'email',
    nullable: true,
  })
  contactEmail?: string | null;

  @ApiPropertyOptional({
    description: 'Physical address',
    example: '123 Business St, Suite 100, City, Country',
    nullable: true,
  })
  address?: string | null;

  @ApiPropertyOptional({
    description: 'Additional metadata (custom fields)',
    type: Object,
    example: { employeeCount: 500, founded: 2020 },
    nullable: true,
  })
  metadata?: Record<string, any> | null;

  @ApiProperty({
    description: 'Organization creation timestamp',
    example: '2024-01-01T00:00:00.000Z',
    format: 'date-time',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'Organization last update timestamp',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  updatedAt!: Date;
}

/**
 * Request DTO for validating organization ID parameter
 */
export class GetOrganizationByIdParamDto {
  @ApiProperty({
    description: 'Organization unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsUUID('4', {
    message: 'Invalid organization ID format. Must be a valid UUID.',
  })
  @IsNotEmpty({ message: 'Organization ID is required' })
  id!: string;
}

/**
 * Query parameters for organization filtering (future expansion)
 */
export class OrganizationQueryDto {
  @ApiPropertyOptional({
    description: 'Include deleted organizations (admin only)',
    example: false,
    default: false,
  })
  @IsOptional()
  includeDeleted?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by organization type',
    enum: OrganizationType,
    enumName: 'OrganizationType',
  })
  @IsOptional()
  @IsEnum(OrganizationType, { message: 'Invalid organization type' })
  type?: OrganizationType;
}

/**
 * DTO for updating organization details
 *
 * All fields are optional - only provided fields will be updated.
 * Includes comprehensive validation for each field.
 */
export class UpdateOrganizationDto {
  @ApiPropertyOptional({
    description: 'Organization type',
    enum: OrganizationType,
    example: OrganizationType.CORPORATE,
    enumName: 'OrganizationType',
  })
  @IsOptional()
  @IsEnum(OrganizationType, {
    message: 'Invalid organization type. Must be "institute" or "corporate"',
  })
  type?: OrganizationType;

  @ApiPropertyOptional({
    description: 'Organization name',
    example: 'Acme Corporation',
    minLength: 1,
    maxLength: 200,
  })
  @IsOptional()
  @IsString({ message: 'Name must be a string' })
  @MinLength(1, { message: 'Name cannot be empty' })
  @MaxLength(200, { message: 'Name must not exceed 200 characters' })
  name?: string;

  @ApiPropertyOptional({
    description:
      'Organization slug (URL-friendly identifier). Auto-generated from name if not provided.',
    example: 'acme-corporation',
    minLength: 1,
    maxLength: 200,
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
  })
  @IsOptional()
  @IsString({ message: 'Slug must be a string' })
  @MinLength(1, { message: 'Slug cannot be empty' })
  @MaxLength(200, { message: 'Slug must not exceed 200 characters' })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'Slug must be lowercase alphanumeric with hyphens only (e.g., "my-company")',
  })
  slug?: string;

  @ApiPropertyOptional({
    description: 'Organization website URL',
    example: 'https://acme.com',
    format: 'uri',
  })
  @IsOptional()
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
    },
    {
      message: 'Website must be a valid URL starting with http:// or https://',
    },
  )
  website?: string;

  @ApiPropertyOptional({
    description: 'Business sectors (at least one required if provided)',
    type: [String],
    example: ['technology', 'education', 'finance'],
    isArray: true,
    minItems: 1,
  })
  @IsOptional()
  @IsArray({ message: 'Sector must be an array of strings' })
  @IsString({ each: true, message: 'Each sector must be a string' })
  @MinLength(1, {
    each: true,
    message: 'Sector values cannot be empty',
  })
  @MaxLength(100, {
    each: true,
    message: 'Each sector must not exceed 100 characters',
  })
  sector?: string[];

  @ApiPropertyOptional({
    description: 'Organization logo URL or path',
    example: 'https://cdn.example.com/logos/acme.png',
  })
  @IsOptional()
  @IsString({ message: 'Logo must be a string' })
  @MaxLength(500, { message: 'Logo URL must not exceed 500 characters' })
  logo?: string;

  @ApiPropertyOptional({
    description: 'Contact phone number (E.164 format recommended)',
    example: '+1234567890',
    pattern: '^\\+?[0-9]{10,15}$',
    minLength: 10,
    maxLength: 15,
  })
  @IsOptional()
  @IsString({ message: 'Phone must be a string' })
  @Matches(/^\+?[0-9]{10,15}$/, {
    message:
      'Phone must be a valid phone number (10-15 digits, optional + prefix)',
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Contact email address',
    example: 'contact@acme.com',
    format: 'email',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Contact email must be a valid email address' })
  @MaxLength(255, {
    message: 'Contact email must not exceed 255 characters',
  })
  contactEmail?: string;

  @ApiPropertyOptional({
    description: 'Physical address',
    example: '123 Business St, Suite 100, City, State, ZIP, Country',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Address must be a string' })
  @MaxLength(500, { message: 'Address must not exceed 500 characters' })
  address?: string;

  @ApiPropertyOptional({
    description: 'Additional metadata (custom fields as JSON object)',
    type: Object,
    example: { employeeCount: 500, founded: 2020, industry: 'Technology' },
  })
  @IsOptional()
  @IsObject({ message: 'Metadata must be a valid JSON object' })
  @Type(() => Object)
  metadata?: Record<string, any>;
}

/**
 * Response DTO for organization update operation
 */
export class UpdateOrganizationResponseDto extends OrganizationResponseDto {
  @ApiProperty({
    description: 'List of fields that were updated',
    type: [String],
    example: ['name', 'website', 'sector'],
  })
  updatedFields?: string[];
}

/**
 * Response DTO for logo upload operation
 *
 * Returns the new logo URL and relevant metadata after successful upload.
 */
export class UpdateLogoResponseDto {
  @ApiProperty({
    description: 'S3 key for the uploaded logo',
    example: 'organization-logos/550e8400-e29b-41d4-a716-446655440000.png',
  })
  key!: string;

  @ApiProperty({
    description: 'Public URL of the uploaded logo',
    example: 'https://cdn.example.com/organization-logos/550e8400.png',
  })
  logoUrl!: string;

  @ApiProperty({
    description: 'File size in bytes',
    example: 245678,
  })
  fileSize!: number;

  @ApiProperty({
    description: 'MIME type of the uploaded file',
    example: 'image/png',
  })
  contentType!: string;

  @ApiProperty({
    description: 'Upload timestamp',
    example: '2024-10-18T12:00:00.000Z',
    format: 'date-time',
  })
  uploadedAt!: Date;

  @ApiProperty({
    description: 'ETag for cache validation and integrity checking',
    example: '"33a64df551425fcc55e4d42a148795d9f25f89d4"',
  })
  etag!: string;
}

/**
 * Response DTO for logo URL retrieval
 *
 * Returns a signed URL for viewing the organization logo.
 */
export class GetLogoUrlResponseDto {
  @ApiProperty({
    description: 'Signed URL for viewing the logo (expires in 1 hour)',
    example:
      'https://bucket.s3.region.amazonaws.com/organization-logos/550e8400.png?X-Amz-Algorithm=...',
  })
  url!: string;

  @ApiProperty({
    description: 'URL expiration time (1 hour from now)',
    example: '2024-10-18T13:00:00.000Z',
    format: 'date-time',
  })
  expiresAt!: Date;

  @ApiProperty({
    description: 'S3 key of the logo',
    example: 'organization-logos/550e8400-e29b-41d4-a716-446655440000.png',
  })
  key!: string;
}
