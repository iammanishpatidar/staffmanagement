import {
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsBoolean,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Enum for sorting fields
 */
export enum DeviceSortField {
  REGISTERED_AT = 'registeredAt',
  LAST_ACTIVE = 'lastActive',
  DEVICE_TYPE = 'deviceType',
  OS = 'os',
  IS_TRUSTED = 'isTrusted',
}

/**
 * Enum for sort order
 */
export enum SortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

/**
 * Query DTO for GET /devices endpoint
 * Supports pagination, filtering, and sorting
 */
export class GetDevicesQueryDto {
  @ApiPropertyOptional({
    description: 'Page number (1-indexed)',
    minimum: 1,
    default: 1,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    minimum: 1,
    maximum: 100,
    default: 10,
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: DeviceSortField,
    default: DeviceSortField.LAST_ACTIVE,
    example: DeviceSortField.LAST_ACTIVE,
  })
  @IsOptional()
  @IsEnum(DeviceSortField)
  sortBy?: DeviceSortField = DeviceSortField.LAST_ACTIVE;

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: SortOrder,
    default: SortOrder.DESC,
    example: SortOrder.DESC,
  })
  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder = SortOrder.DESC;

  @ApiPropertyOptional({
    description: 'Filter by device type',
    example: 'mobile',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  deviceType?: string;

  @ApiPropertyOptional({
    description: 'Filter by operating system',
    example: 'iOS',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  os?: string;

  @ApiPropertyOptional({
    description: 'Filter by trusted status',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isTrusted?: boolean;

  @ApiPropertyOptional({
    description: 'Search by device label',
    example: 'My iPhone',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}

/**
 * Single device response DTO
 * Represents a device in the response
 */
export class DeviceResponseDto {
  @ApiProperty({
    description: 'Unique device identifier',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id!: string;

  @ApiProperty({
    description: 'User agent string of the device',
    example:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X) AppleWebKit/605.1.15',
  })
  userAgent!: string;

  @ApiPropertyOptional({
    description: 'IP address of the device',
    example: '192.168.1.1',
    nullable: true,
  })
  ipAddress?: string | null;

  @ApiPropertyOptional({
    description: 'Type of device (mobile, desktop, tablet, etc.)',
    example: 'mobile',
    nullable: true,
  })
  deviceType?: string | null;

  @ApiPropertyOptional({
    description: 'Operating system of the device',
    example: 'iOS 14.7.1',
    nullable: true,
  })
  os?: string | null;

  @ApiPropertyOptional({
    description: 'Application version',
    example: '1.0.0',
    nullable: true,
  })
  appVersion?: string | null;

  @ApiPropertyOptional({
    description: 'Custom label for the device',
    example: 'My iPhone 12',
    nullable: true,
  })
  deviceLabel?: string | null;

  @ApiProperty({
    description: 'Whether the device is trusted',
    example: true,
  })
  isTrusted!: boolean;

  @ApiProperty({
    description: 'Date and time when the device was first registered',
    example: '2025-10-01T10:30:00Z',
  })
  registeredAt!: Date;

  @ApiPropertyOptional({
    description: 'Date and time of last activity from this device',
    example: '2025-10-01T15:45:00Z',
    nullable: true,
  })
  lastActive?: Date | null;

  @ApiPropertyOptional({
    description: 'Indicates if this is the current device',
    example: true,
  })
  isCurrentDevice?: boolean;

  constructor(partial: Partial<DeviceResponseDto>) {
    Object.assign(this, partial);
  }
}

/**
 * Pagination metadata DTO
 */
export class PaginationMetaDto {
  @ApiProperty({
    description: 'Current page number',
    example: 1,
  })
  currentPage!: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 10,
  })
  perPage!: number;

  @ApiProperty({
    description: 'Total number of items',
    example: 45,
  })
  totalItems!: number;

  @ApiProperty({
    description: 'Total number of pages',
    example: 5,
  })
  totalPages!: number;

  @ApiProperty({
    description: 'Whether there is a next page',
    example: true,
  })
  hasNextPage!: boolean;

  @ApiProperty({
    description: 'Whether there is a previous page',
    example: false,
  })
  hasPreviousPage!: boolean;

  constructor(partial: Partial<PaginationMetaDto>) {
    Object.assign(this, partial);
  }
}

/**
 * Paginated response DTO for device list
 */
export class GetDevicesResponseDto {
  @ApiProperty({
    description: 'Array of devices',
    type: [DeviceResponseDto],
  })
  data!: DeviceResponseDto[];

  @ApiProperty({
    description: 'Pagination metadata',
    type: PaginationMetaDto,
  })
  meta!: PaginationMetaDto;

  constructor(partial: Partial<GetDevicesResponseDto>) {
    Object.assign(this, partial);
  }
}

/**
 * DTO for updating device trust status
 */
export class UpdateDeviceTrustDto {
  @ApiProperty({
    description: 'Whether to trust the device',
    example: true,
  })
  @IsBoolean()
  isTrusted!: boolean;
}

/**
 * DTO for updating device label
 */
export class UpdateDeviceLabelDto {
  @ApiProperty({
    description: 'Custom label for the device',
    example: 'My Work Laptop',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  deviceLabel!: string;
}
