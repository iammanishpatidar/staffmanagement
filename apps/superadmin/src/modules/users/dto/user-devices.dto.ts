import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsBoolean, IsDateString, IsEnum } from 'class-validator';

/**
 * Device Trust Status Filter
 */
export enum DeviceTrustStatus {
  TRUSTED = 'trusted',
  UNTRUSTED = 'untrusted',
  ALL = 'all',
}

/**
 * Device Type Filter
 */
export enum DeviceTypeFilter {
  DESKTOP = 'desktop',
  MOBILE = 'mobile',
  TABLET = 'tablet',
  ALL = 'all',
}

/**
 * Query parameters for filtering user devices
 */
export class UserDevicesQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by device trust status',
    enum: DeviceTrustStatus,
    default: DeviceTrustStatus.ALL,
    example: DeviceTrustStatus.TRUSTED,
  })
  @IsOptional()
  @IsEnum(DeviceTrustStatus)
  trustStatus?: DeviceTrustStatus;

  @ApiPropertyOptional({
    description: 'Filter by device type',
    enum: DeviceTypeFilter,
    default: DeviceTypeFilter.ALL,
    example: DeviceTypeFilter.MOBILE,
  })
  @IsOptional()
  @IsEnum(DeviceTypeFilter)
  deviceType?: DeviceTypeFilter;

  @ApiPropertyOptional({
    description: 'Filter devices registered after this date (ISO 8601)',
    example: '2024-01-01T00:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  registeredAfter?: string;

  @ApiPropertyOptional({
    description: 'Filter devices by last active after this date (ISO 8601)',
    example: '2024-01-01T00:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  lastActiveAfter?: string;

  @ApiPropertyOptional({
    description: 'Include session count for each device',
    default: true,
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  includeSessionCount?: boolean;

  @ApiPropertyOptional({
    description: 'Include active sessions count for each device',
    default: true,
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  includeActiveSessionCount?: boolean;
}

/**
 * Device Detail Information
 */
export class DeviceDetailDto {
  @ApiProperty({
    description: 'Device ID',
    example: '789e0123-e45b-67d3-a456-426614174000',
  })
  id!: string;

  @ApiProperty({
    description: 'User agent string',
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  })
  userAgent!: string;

  @ApiProperty({
    description: 'IP address of the device',
    example: '192.168.1.1',
    nullable: true,
  })
  ipAddress!: string | null;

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
    description: 'App version',
    example: '1.0.0',
    nullable: true,
  })
  appVersion!: string | null;

  @ApiProperty({
    description: 'Device label/name',
    example: 'Chrome on Windows',
    nullable: true,
  })
  deviceLabel!: string | null;

  @ApiProperty({
    description: 'Whether device is trusted',
    example: false,
  })
  isTrusted!: boolean;

  @ApiProperty({
    description: 'Device registration timestamp',
    example: '2024-01-01T10:00:00Z',
  })
  registeredAt!: Date;

  @ApiProperty({
    description: 'Last activity timestamp',
    example: '2024-01-15T14:30:00Z',
    nullable: true,
  })
  lastActive!: Date | null;

  @ApiPropertyOptional({
    description: 'Total number of sessions from this device',
    example: 5,
  })
  totalSessions?: number;

  @ApiPropertyOptional({
    description: 'Number of active sessions from this device',
    example: 1,
  })
  activeSessions?: number;

  @ApiProperty({
    description: 'Days since last activity',
    example: 5,
    nullable: true,
  })
  daysSinceLastActive!: number | null;

  @ApiProperty({
    description: 'Days since registration',
    example: 45,
  })
  daysSinceRegistration!: number;

  @ApiProperty({
    description: 'Whether device is currently active (has active sessions)',
    example: true,
  })
  isCurrentlyActive!: boolean;
}

/**
 * Device Statistics
 */
export class DeviceStatisticsDto {
  @ApiProperty({
    description: 'Total number of devices',
    example: 5,
  })
  totalDevices!: number;

  @ApiProperty({
    description: 'Number of trusted devices',
    example: 2,
  })
  trustedDevices!: number;

  @ApiProperty({
    description: 'Number of untrusted devices',
    example: 3,
  })
  untrustedDevices!: number;

  @ApiProperty({
    description: 'Number of devices with active sessions',
    example: 2,
  })
  activeDevices!: number;

  @ApiProperty({
    description: 'Breakdown by device type',
    example: {
      desktop: 3,
      mobile: 2,
      tablet: 0,
    },
  })
  deviceTypeBreakdown!: Record<string, number>;

  @ApiProperty({
    description: 'Breakdown by operating system',
    example: {
      'Windows 11': 2,
      'iOS 16': 1,
      'Android 13': 1,
      macOS: 1,
    },
  })
  osBreakdown!: Record<string, number>;

  @ApiProperty({
    description: 'Most recently registered device timestamp',
    example: '2024-01-15T10:30:00Z',
    nullable: true,
  })
  mostRecentDevice!: Date | null;

  @ApiProperty({
    description: 'Oldest registered device timestamp',
    example: '2024-01-01T08:00:00Z',
    nullable: true,
  })
  oldestDevice!: Date | null;

  @ApiProperty({
    description: 'Most recently active device timestamp',
    example: '2024-01-15T14:30:00Z',
    nullable: true,
  })
  mostRecentActivity!: Date | null;

  @ApiProperty({
    description: 'Average days since last activity',
    example: 7,
    nullable: true,
  })
  averageDaysSinceActivity!: number | null;
}

/**
 * User Devices Response DTO
 */
export class UserDevicesResponseDto {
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
    description: 'List of devices',
    type: [DeviceDetailDto],
  })
  devices!: DeviceDetailDto[];

  @ApiProperty({
    description: 'Device statistics',
    type: DeviceStatisticsDto,
  })
  statistics!: DeviceStatisticsDto;

  @ApiPropertyOptional({
    description: 'Applied filters',
    example: {
      trustStatus: 'all',
      includeSessionCount: true,
    },
  })
  filters?: Partial<UserDevicesQueryDto>;
}
