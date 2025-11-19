import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  IsBoolean,
  MinLength,
  MaxLength,
  Min,
  Max,
  IsObject,
  IsUUID,
} from 'class-validator';
import { Transform } from 'class-transformer';
import {
  GroupType,
  GroupStatus,
  GroupRole,
  GroupMemberStatus,
} from '@acme/database';

// Create Group DTOs
export class CreateGroupDto {
  @ApiProperty({
    description: 'Group name',
    example: 'Advanced React Developers',
    minLength: 1,
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name!: string;

  @ApiProperty({
    description: 'Group description',
    example:
      'A community for advanced React developers to share knowledge and collaborate',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiProperty({
    description: 'Group type',
    enum: GroupType,
    example: GroupType.PRIVATE,
  })
  @IsEnum(GroupType)
  type!: GroupType;

  @ApiProperty({
    description: 'Maximum number of members',
    example: 100,
    required: false,
    minimum: 1,
    maximum: 10000,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10000)
  maxMembers?: number;

  @ApiProperty({
    description: 'Group settings',
    example: { allowMemberInvites: true, requireApproval: false },
    required: false,
  })
  @IsOptional()
  @IsObject()
  settings?: Record<string, any>;

  @ApiProperty({
    description: 'Group metadata',
    example: { tags: ['react', 'javascript'], category: 'development' },
    required: false,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

export class UpdateGroupDto {
  @ApiProperty({
    description: 'Group name',
    example: 'Advanced React Developers',
    required: false,
    minLength: 1,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name?: string;

  @ApiProperty({
    description: 'Group description',
    example:
      'A community for advanced React developers to share knowledge and collaborate',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiProperty({
    description: 'Group type',
    enum: GroupType,
    example: GroupType.PRIVATE,
    required: false,
  })
  @IsOptional()
  @IsEnum(GroupType)
  type?: GroupType;

  @ApiProperty({
    description: 'Maximum number of members',
    example: 100,
    required: false,
    minimum: 1,
    maximum: 10000,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10000)
  maxMembers?: number;

  @ApiProperty({
    description: 'Group settings',
    example: { allowMemberInvites: true, requireApproval: false },
    required: false,
  })
  @IsOptional()
  @IsObject()
  settings?: Record<string, any>;

  @ApiProperty({
    description: 'Group metadata',
    example: { tags: ['react', 'javascript'], category: 'development' },
    required: false,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;

  @ApiProperty({
    description: 'Whether the group is featured',
    example: false,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;
}

// Group Query DTOs
export class GetGroupsQueryDto {
  @ApiProperty({
    description: 'Group type filter',
    enum: GroupType,
    required: false,
  })
  @IsOptional()
  @IsEnum(GroupType)
  type?: GroupType;

  @ApiProperty({
    description: 'Group status filter',
    enum: GroupStatus,
    required: false,
    default: GroupStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(GroupStatus)
  status?: GroupStatus;

  @ApiProperty({
    description: 'Search term for group name or description',
    example: 'react',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiProperty({
    description: 'Page number',
    example: 1,
    required: false,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 20,
    required: false,
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number;
}

// Member Management DTOs
export class GetMembersQueryDto {
  @ApiProperty({
    description: 'Member role filter',
    enum: GroupRole,
    required: false,
  })
  @IsOptional()
  @IsEnum(GroupRole)
  role?: GroupRole;

  @ApiProperty({
    description: 'Member status filter',
    enum: GroupMemberStatus,
    required: false,
    default: GroupMemberStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(GroupMemberStatus)
  status?: GroupMemberStatus;

  @ApiProperty({
    description: 'Search term for member name or email',
    example: 'john',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiProperty({
    description: 'Page number',
    example: 1,
    required: false,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 20,
    required: false,
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class UpdateMemberRoleDto {
  @ApiProperty({
    description: 'New role for the member',
    enum: GroupRole,
    example: GroupRole.MODERATOR,
  })
  @IsEnum(GroupRole)
  role!: GroupRole;
}

export class AddMemberDto {
  @ApiProperty({
    description: 'User ID (auth_id) to add to the group',
    example: 'user-uuid-here',
  })
  @IsUUID()
  userId!: string;

  @ApiProperty({
    description: 'Role to assign to the user',
    enum: GroupRole,
    example: GroupRole.MEMBER,
    required: false,
    default: GroupRole.MEMBER,
  })
  @IsOptional()
  @IsEnum(GroupRole)
  role?: GroupRole;
}

// Response DTOs
export class GroupResponseDto {
  @ApiProperty({ description: 'Group ID', example: 'group-uuid-here' })
  id!: string;

  @ApiProperty({
    description: 'Group name',
    example: 'Advanced React Developers',
  })
  name!: string;

  @ApiProperty({
    description: 'Group slug',
    example: 'advanced-react-developers',
  })
  slug!: string;

  @ApiProperty({
    description: 'Group description',
    example: 'A community for advanced React developers',
  })
  description?: string;

  @ApiProperty({
    description: 'Group type',
    enum: GroupType,
    example: GroupType.PRIVATE,
  })
  type!: GroupType;

  @ApiProperty({
    description: 'Group status',
    enum: GroupStatus,
    example: GroupStatus.ACTIVE,
  })
  status!: GroupStatus;

  @ApiProperty({
    description: 'Group avatar URL',
    example: 'https://example.com/avatar.jpg',
  })
  avatarUrl?: string;

  @ApiProperty({
    description: 'Group cover URL',
    example: 'https://example.com/cover.jpg',
  })
  coverUrl?: string;

  @ApiProperty({ description: 'Current member count', example: 25 })
  memberCount!: number;

  @ApiProperty({ description: 'Maximum members allowed', example: 100 })
  maxMembers?: number;

  @ApiProperty({ description: 'Whether the group is featured', example: false })
  isFeatured!: boolean;

  @ApiProperty({
    description: 'Group creation date',
    example: '2024-01-01T00:00:00Z',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'Group last update date',
    example: '2024-01-01T00:00:00Z',
  })
  updatedAt!: Date;
}

export class MemberResponseDto {
  @ApiProperty({ description: 'Member ID', example: 'member-uuid-here' })
  id!: string;

  @ApiProperty({ description: 'User ID', example: 'user-uuid-here' })
  userId!: string;

  @ApiProperty({
    description: 'Member role',
    enum: GroupRole,
    example: GroupRole.MEMBER,
  })
  role!: GroupRole;

  @ApiProperty({
    description: 'Member status',
    enum: GroupMemberStatus,
    example: GroupMemberStatus.ACTIVE,
  })
  status!: GroupMemberStatus;

  @ApiProperty({ description: 'Join date', example: '2024-01-01T00:00:00Z' })
  joinedAt!: Date;

  @ApiProperty({
    description: 'Last active date',
    example: '2024-01-01T00:00:00Z',
  })
  lastActiveAt?: Date;

  @ApiProperty({ description: 'User email', example: 'user@example.com' })
  email?: string;

  @ApiProperty({ description: 'User first name', example: 'John' })
  firstName?: string;

  @ApiProperty({ description: 'User last name', example: 'Doe' })
  lastName?: string;

  @ApiProperty({
    description: 'User avatar URL',
    example: 'https://example.com/avatar.jpg',
  })
  avatarUrl?: string;
}
