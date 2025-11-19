import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsInt, Min, Max, IsString, IsBoolean, IsDateString, IsUUID } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { UserRole } from '@acme/database';

/**
 * Sort Order Enum
 */
export enum SortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

/**
 * Sortable Fields Enum
 */
export enum UserSortField {
  EMAIL = 'email',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
  LAST_LOGIN = 'lastLogin',
  ROLE = 'role',
  IS_VERIFIED = 'isVerified',
}

/**
 * Query DTO for listing users with advanced filtering, pagination, and sorting
 *
 * @example
 * GET /admin/users?page=1&limit=20&role=student&isVerified=true&sortBy=createdAt&sortOrder=DESC
 */
export class ListUsersQueryDto {
  // ==================== Pagination ====================

  @ApiPropertyOptional({
    description: 'Page number (1-based)',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    example: 20,
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  // ==================== Sorting ====================

  @ApiPropertyOptional({
    description: 'Field to sort by',
    enum: UserSortField,
    example: UserSortField.CREATED_AT,
    default: UserSortField.CREATED_AT,
  })
  @IsOptional()
  @IsEnum(UserSortField)
  sortBy?: UserSortField = UserSortField.CREATED_AT;

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: SortOrder,
    example: SortOrder.DESC,
    default: SortOrder.DESC,
  })
  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder = SortOrder.DESC;

  // ==================== Filters ====================

  @ApiPropertyOptional({
    description: 'Filter by email (exact match or partial)',
    example: 'user@example.com',
  })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({
    description: 'Filter by user role',
    enum: UserRole,
    example: UserRole.STUDENT,
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({
    description: 'Filter by verification status',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isVerified?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by OAuth provider',
    example: 'google',
  })
  @IsOptional()
  @IsString()
  oauthProvider?: string;

  @ApiPropertyOptional({
    description: 'Search by first name (case-insensitive partial match)',
    example: 'John',
  })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({
    description: 'Search by last name (case-insensitive partial match)',
    example: 'Doe',
  })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({
    description: 'Filter users created after this date',
    example: '2024-01-01',
  })
  @IsOptional()
  @IsDateString()
  createdAfter?: string;

  @ApiPropertyOptional({
    description: 'Filter users created before this date',
    example: '2024-12-31',
  })
  @IsOptional()
  @IsDateString()
  createdBefore?: string;

  @ApiPropertyOptional({
    description: 'Filter by last login after this date',
    example: '2024-01-01',
  })
  @IsOptional()
  @IsDateString()
  lastLoginAfter?: string;

  @ApiPropertyOptional({
    description: 'Include soft-deleted users',
    example: false,
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  includeDeleted?: boolean = false;

  @ApiPropertyOptional({
    description: 'Search across email, first name, and last name',
    example: 'john',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by specific user ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;
}

/**
 * User Response DTO
 */
export class UserResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;

  @ApiProperty({ enum: UserRole, example: UserRole.STUDENT })
  role!: UserRole;

  @ApiProperty({ example: true })
  isVerified!: boolean;

  @ApiPropertyOptional({ example: '2024-01-15T10:30:00Z' })
  lastLogin?: Date | null;

  @ApiPropertyOptional({ example: 'google' })
  oauthProvider?: string | null;

  @ApiPropertyOptional({ example: '123456789' })
  oauthProviderId?: string | null;

  @ApiPropertyOptional({ example: 'John' })
  firstName?: string | null;

  @ApiPropertyOptional({ example: 'Doe' })
  lastName?: string | null;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg' })
  profilePictureUrl?: string | null;

  @ApiProperty({ example: '2024-01-01T00:00:00Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt!: Date;

  @ApiPropertyOptional({ example: null })
  deletedAt?: Date | null;

  // Profile information (if exists)
  @ApiPropertyOptional({
    description: 'User profile information',
    example: {
      phoneNumber: '+1234567890',
      dateOfBirth: '1990-01-01',
      gender: 'male',
      bio: 'Software developer',
    },
  })
  profile?: {
    phoneNumber?: string | null;
    dateOfBirth?: string | null;
    gender?: string | null;
    avatarUrl?: string | null;
    bio?: string | null;
  } | null;

  // Organization information (if exists)
  @ApiPropertyOptional({
    description: 'Organization information',
    example: {
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'Acme Corp',
      slug: 'acme-corp',
    },
  })
  organization?: {
    id: string;
    name: string;
    slug: string;
  } | null;

  // Session statistics
  @ApiPropertyOptional({
    description: 'Active session count',
    example: 3,
  })
  activeSessionCount?: number;
}

/**
 * Pagination Metadata DTO
 */
export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  currentPage!: number;

  @ApiProperty({ example: 20 })
  itemsPerPage!: number;

  @ApiProperty({ example: 150 })
  totalItems!: number;

  @ApiProperty({ example: 8 })
  totalPages!: number;

  @ApiProperty({ example: true })
  hasNextPage!: boolean;

  @ApiProperty({ example: false })
  hasPreviousPage!: boolean;
}

/**
 * List Users Response DTO
 */
export class ListUsersResponseDto {
  @ApiProperty({
    description: 'Array of users',
    type: [UserResponseDto],
  })
  users!: UserResponseDto[];

  @ApiProperty({
    description: 'Pagination metadata',
    type: PaginationMetaDto,
  })
  pagination!: PaginationMetaDto;

  @ApiProperty({
    description: 'Applied filters',
    example: { role: 'student', isVerified: true },
  })
  filters!: Partial<ListUsersQueryDto>;
}
