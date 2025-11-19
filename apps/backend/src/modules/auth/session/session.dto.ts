import { ApiProperty } from '@nestjs/swagger';

export class SessionDeviceDto {
  @ApiProperty({ format: 'uuid', description: 'Device ID' })
  id!: string;
  @ApiProperty({
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    description: 'User agent string',
  })
  userAgent!: string;
  @ApiProperty({
    example: '192.168.1.100',
    description: 'IP address',
    nullable: true,
  })
  ipAddress?: string | null;
  @ApiProperty({
    example: 'desktop',
    description: 'Device type',
    nullable: true,
  })
  deviceType?: string | null;
  @ApiProperty({
    example: 'Windows 10',
    description: 'Operating system',
    nullable: true,
  })
  os?: string | null;
  @ApiProperty({ example: '1.0.0', description: 'App version', nullable: true })
  appVersion?: string | null;
  @ApiProperty({
    example: 'My Work Laptop',
    description: 'User-defined device label',
    nullable: true,
  })
  deviceLabel?: string | null;
  @ApiProperty({ example: true, description: 'Whether this device is trusted' })
  isTrusted!: boolean;
  @ApiProperty({
    example: '2024-01-15T10:30:00.000Z',
    description: 'When the device was registered',
  })
  registeredAt!: Date;
  @ApiProperty({
    example: '2024-01-15T10:30:00.000Z',
    description: 'Last time this device was active',
    nullable: true,
  })
  lastActive?: Date | null;
}

export class SessionResponseDto {
  @ApiProperty({ format: 'uuid', description: 'Session ID' })
  id!: string;
  @ApiProperty({
    example: '192.168.1.100',
    description: 'IP address when session was created',
    nullable: true,
  })
  ipAddress?: string | null;
  @ApiProperty({
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    description: 'User agent when session was created',
    nullable: true,
  })
  userAgent?: string | null;
  @ApiProperty({
    example: '2024-01-15T10:30:00.000Z',
    description: 'When the session was created',
  })
  createdAt!: Date;
  @ApiProperty({
    example: '2024-01-15T12:45:00.000Z',
    description: 'Last time the session was active',
    nullable: true,
  })
  lastSeenAt?: Date | null;
  @ApiProperty({
    example: true,
    description: 'Whether the session is currently active',
  })
  isActive!: boolean;
  @ApiProperty({
    type: SessionDeviceDto,
    description: 'Device information associated with this session',
    nullable: true,
  })
  device?: SessionDeviceDto | null;
}

export class SessionsListResponseDto {
  @ApiProperty({
    type: [SessionResponseDto],
    description: 'List of active sessions for the current user',
  })
  sessions!: SessionResponseDto[];
  @ApiProperty({ example: 3, description: 'Total number of active sessions' })
  total!: number;
  @ApiProperty({ example: 'Sessions retrieved successfully' })
  message!: string;
}
