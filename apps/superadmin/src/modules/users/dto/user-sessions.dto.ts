import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsBoolean, IsDateString, IsEnum } from 'class-validator';

/**
 * Session Status Filter
 */
export enum SessionStatus {
  ACTIVE = 'active',
  REVOKED = 'revoked',
  ALL = 'all',
}

/**
 * Query parameters for filtering user sessions
 */
export class UserSessionsQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by session status',
    enum: SessionStatus,
    default: SessionStatus.ALL,
    example: SessionStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(SessionStatus)
  status?: SessionStatus;

  @ApiPropertyOptional({
    description: 'Filter sessions created after this date (ISO 8601)',
    example: '2024-01-01T00:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  createdAfter?: string;

  @ApiPropertyOptional({
    description: 'Filter sessions created before this date (ISO 8601)',
    example: '2024-12-31T23:59:59Z',
  })
  @IsOptional()
  @IsDateString()
  createdBefore?: string;

  @ApiPropertyOptional({
    description: 'Include device information for each session',
    default: true,
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  includeDevice?: boolean;
}

/**
 * Session Device Information
 */
export class SessionDeviceDto {
  @ApiProperty({
    description: 'Device ID',
    example: '789e0123-e45b-67d3-a456-426614174000',
  })
  id!: string;

  @ApiProperty({
    description: 'Device label/name',
    example: 'Chrome on Windows',
    nullable: true,
  })
  deviceLabel!: string | null;

  @ApiProperty({
    description: 'Device type',
    example: 'desktop',
    nullable: true,
  })
  deviceType!: string | null;

  @ApiProperty({
    description: 'Operating system',
    example: 'Windows 11',
    nullable: true,
  })
  os!: string | null;

  @ApiProperty({
    description: 'Whether device is trusted',
    example: false,
  })
  isTrusted!: boolean;
}

/**
 * Individual Session Detail
 */
export class SessionDetailDto {
  @ApiProperty({
    description: 'Session ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id!: string;

  @ApiProperty({
    description: 'IP address of the session',
    example: '192.168.1.1',
    nullable: true,
  })
  ipAddress!: string | null;

  @ApiProperty({
    description: 'User agent string',
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    nullable: true,
  })
  userAgent!: string | null;

  @ApiProperty({
    description: 'Session creation timestamp',
    example: '2024-01-15T10:30:00Z',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'Last activity timestamp',
    example: '2024-01-15T14:30:00Z',
    nullable: true,
  })
  lastSeenAt!: Date | null;

  @ApiProperty({
    description: 'Session revocation timestamp (null if active)',
    example: null,
    nullable: true,
  })
  revokedAt!: Date | null;

  @ApiProperty({
    description: 'Whether session is currently active',
    example: true,
  })
  isActive!: boolean;

  @ApiPropertyOptional({
    description: 'Device information (if includeDevice=true)',
    type: SessionDeviceDto,
    nullable: true,
  })
  device?: SessionDeviceDto | null;

  @ApiProperty({
    description: 'Session duration in minutes',
    example: 240,
    nullable: true,
  })
  durationMinutes!: number | null;
}

/**
 * Session Statistics
 */
export class SessionStatisticsDto {
  @ApiProperty({
    description: 'Total number of sessions',
    example: 15,
  })
  totalSessions!: number;

  @ApiProperty({
    description: 'Number of active sessions',
    example: 3,
  })
  activeSessions!: number;

  @ApiProperty({
    description: 'Number of revoked sessions',
    example: 12,
  })
  revokedSessions!: number;

  @ApiProperty({
    description: 'Number of unique devices used',
    example: 5,
  })
  uniqueDevices!: number;

  @ApiProperty({
    description: 'Most recent session creation time',
    example: '2024-01-15T10:30:00Z',
    nullable: true,
  })
  mostRecentSession!: Date | null;

  @ApiProperty({
    description: 'Oldest session creation time',
    example: '2024-01-01T08:00:00Z',
    nullable: true,
  })
  oldestSession!: Date | null;

  @ApiProperty({
    description: 'Average session duration in minutes',
    example: 180,
    nullable: true,
  })
  averageDurationMinutes!: number | null;
}

/**
 * User Sessions Response DTO
 */
export class UserSessionsResponseDto {
  @ApiProperty({
    description: 'User ID',
    example: '46900fa3-59a0-4dc9-8465-0c19371e7ec9',
  })
  userId!: string;

  @ApiProperty({
    description: 'User email',
    example: 'user@example.com',
  })
  userEmail!: string;

  @ApiProperty({
    description: 'List of sessions',
    type: [SessionDetailDto],
  })
  sessions!: SessionDetailDto[];

  @ApiProperty({
    description: 'Session statistics',
    type: SessionStatisticsDto,
  })
  statistics!: SessionStatisticsDto;

  @ApiPropertyOptional({
    description: 'Applied filters',
    example: {
      status: 'active',
      includeDevice: true,
    },
  })
  filters?: Partial<UserSessionsQueryDto>;
}
