import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsBoolean } from 'class-validator';
import { UserRole } from '@acme/database';

/**
 * Update User DTO
 *
 * Allows SuperAdmin to update:
 * - User role (student ↔ admin)
 * - Verification status
 *
 * @example
 * {
 *   "role": "admin",
 *   "isVerified": true
 * }
 */
export class UpdateUserDto {
  @ApiPropertyOptional({
    description: 'Update user role',
    enum: UserRole,
    example: UserRole.ADMIN,
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({
    description: 'Update email verification status',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;
}

/**
 * Update User Response DTO
 */
export class UpdateUserResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;

  @ApiProperty({ enum: UserRole, example: UserRole.ADMIN })
  role!: UserRole;

  @ApiProperty({ example: true })
  isVerified!: boolean;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt!: Date;

  @ApiProperty({
    description: 'List of fields that were updated',
    example: ['role', 'isVerified'],
  })
  updatedFields!: string[];
}

/**
 * Audit Log Entry DTO
 */
export class AuditLogEntryDto {
  @ApiProperty({ example: 'role' })
  field!: string;

  @ApiProperty({ example: 'student' })
  oldValue!: any;

  @ApiProperty({ example: 'admin' })
  newValue!: any;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  changedAt!: Date;

  @ApiProperty({ example: 'cf508fb7-65d6-4806-8552-0ebb944afb0c' })
  changedBy!: string;
}
