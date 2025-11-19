import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@acme/database';

/**
 * User Profile Detail DTO
 */
export class UserProfileDetailDto {
  @ApiPropertyOptional({ example: '+1234567890' })
  phoneNumber?: string | null;

  @ApiPropertyOptional({ example: '1990-01-01' })
  dateOfBirth?: string | null;

  @ApiPropertyOptional({ enum: ['male', 'female', 'non_binary', 'other', 'prefer_not_to_say'] })
  gender?: string | null;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg' })
  avatarUrl?: string | null;

  @ApiPropertyOptional({ example: 'Passionate software developer' })
  bio?: string | null;

  @ApiProperty({ example: '2024-01-01T00:00:00Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt!: Date;
}

/**
 * Organization Detail DTO
 */
export class OrganizationDetailDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id!: string;

  @ApiProperty({ example: 'Acme Corp' })
  name!: string;

  @ApiProperty({ example: 'acme-corp' })
  slug!: string;

  @ApiPropertyOptional({ example: 'https://acme.com' })
  website?: string | null;

  @ApiPropertyOptional({ example: 'https://acme.com/logo.png' })
  logo?: string | null;

  @ApiPropertyOptional({ example: '+1234567890' })
  phone?: string | null;

  @ApiPropertyOptional({ example: 'contact@acme.com' })
  contactEmail?: string | null;

  @ApiPropertyOptional({ example: '123 Main St, City, State 12345' })
  address?: string | null;

  @ApiProperty({ example: '2024-01-01T00:00:00Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt!: Date;
}

/**
 * Session Detail DTO
 */
export class SessionDetailDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id!: string;

  @ApiProperty({ example: '192.168.1.1' })
  ipAddress?: string | null;

  @ApiProperty({ example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)...' })
  userAgent?: string | null;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  createdAt!: Date;

  @ApiPropertyOptional({ example: '2024-01-15T14:30:00Z' })
  lastSeenAt?: Date | null;

  @ApiPropertyOptional({ example: null })
  revokedAt?: Date | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiPropertyOptional({
    description: 'Device information',
    example: {
      id: '987e6543-e21b-12d3-a456-426614174000',
      deviceLabel: 'Chrome on Windows',
      isTrusted: false,
    },
  })
  device?: {
    id: string;
    deviceLabel?: string | null;
    isTrusted: boolean;
  } | null;
}

/**
 * Device Detail DTO
 */
export class DeviceDetailDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id!: string;

  @ApiProperty({ example: 'Mozilla/5.0...' })
  userAgent!: string;

  @ApiPropertyOptional({ example: '192.168.1.1' })
  ipAddress?: string | null;

  @ApiPropertyOptional({ example: 'mobile' })
  deviceType?: string | null;

  @ApiPropertyOptional({ example: 'Windows' })
  os?: string | null;

  @ApiPropertyOptional({ example: 'Chrome on Windows' })
  deviceLabel?: string | null;

  @ApiProperty({ example: false })
  isTrusted!: boolean;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  registeredAt!: Date;

  @ApiPropertyOptional({ example: '2024-01-20T14:30:00Z' })
  lastActive?: Date | null;

  @ApiProperty({ example: 5 })
  sessionCount!: number;
}

/**
 * User Statistics DTO
 */
export class UserStatisticsDto {
  @ApiProperty({ example: 5 })
  totalSessions!: number;

  @ApiProperty({ example: 2 })
  activeSessions!: number;

  @ApiProperty({ example: 3 })
  totalDevices!: number;

  @ApiProperty({ example: 1 })
  trustedDevices!: number;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  lastLogin?: Date | null;

  @ApiProperty({ example: '2024-01-01T00:00:00Z' })
  accountCreated!: Date;

  @ApiProperty({ example: 45 })
  accountAgeInDays!: number;
}

/**
 * Complete User Details Response DTO
 */
export class UserDetailsResponseDto {
  @ApiProperty({
    description: 'Basic user information',
    example: {
      id: '123e4567-e89b-12d3-a456-426614174000',
      email: 'user@example.com',
      role: 'student',
      isVerified: true,
      firstName: 'John',
      lastName: 'Doe',
      profilePictureUrl: 'https://example.com/avatar.jpg',
      oauthProvider: null,
      oauthProviderId: null,
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-15T10:30:00Z',
      deletedAt: null,
    },
  })
  user!: {
    id: string;
    email: string;
    role: UserRole;
    isVerified: boolean;
    firstName?: string | null;
    lastName?: string | null;
    profilePictureUrl?: string | null;
    oauthProvider?: string | null;
    oauthProviderId?: string | null;
    lastLogin?: Date | null;
    createdAt: Date;
    updatedAt: Date;
    deletedAt?: Date | null;
  };

  @ApiPropertyOptional({
    description: 'Extended user profile',
    type: UserProfileDetailDto,
  })
  profile?: UserProfileDetailDto | null;

  @ApiPropertyOptional({
    description: 'User organization',
    type: OrganizationDetailDto,
  })
  organization?: OrganizationDetailDto | null;

  @ApiProperty({
    description: 'User statistics',
    type: UserStatisticsDto,
  })
  statistics!: UserStatisticsDto;

  @ApiProperty({
    description: 'Active sessions',
    type: [SessionDetailDto],
  })
  activeSessions!: SessionDetailDto[];

  @ApiProperty({
    description: 'All devices',
    type: [DeviceDetailDto],
  })
  devices!: DeviceDetailDto[];
}
