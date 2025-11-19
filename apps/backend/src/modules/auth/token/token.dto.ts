import { ApiProperty } from '@nestjs/swagger';
import {
  IsOptional,
  IsUUID,
  IsBoolean,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

/**
 * Query parameters for filtering refresh token chains
 * Used for GET /tokens/refresh (admin/dev debug endpoint)
 */
export class GetRefreshTokensQueryDto {
  @ApiProperty({
    description: 'Filter by user/auth ID',
    format: 'uuid',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  authId?: string;

  @ApiProperty({
    description: 'Filter by session ID',
    format: 'uuid',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  sessionId?: string;

  @ApiProperty({
    description: 'Filter by token family ID (rotation chain)',
    format: 'uuid',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  familyId?: string;

  @ApiProperty({
    description: 'Include invalidated tokens in results',
    example: false,
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  includeInvalidated?: boolean;

  @ApiProperty({
    description: 'Include consumed tokens in results',
    example: false,
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  includeConsumed?: boolean;

  @ApiProperty({
    description: 'Include only tokens with detected reuse',
    example: false,
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  onlyDetectedReuse?: boolean;

  @ApiProperty({
    description: 'Maximum number of results to return',
    example: 50,
    required: false,
    default: 50,
    minimum: 1,
    maximum: 500,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;

  @ApiProperty({
    description: 'Number of results to skip (for pagination)',
    example: 0,
    required: false,
    default: 0,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

/**
 * Response DTO for a single refresh token in the chain
 */
export class RefreshTokenDebugDto {
  @ApiProperty({ format: 'uuid', description: 'Token ID' })
  id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Family ID - groups all tokens in a rotation chain',
  })
  familyId!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Session ID this token belongs to',
  })
  sessionId!: string;

  @ApiProperty({ format: 'uuid', description: 'User/Auth ID' })
  authId!: string;

  @ApiProperty({
    description: 'Partial token hash for identification (first 16 chars)',
    example: 'a1b2c3d4e5f6g7h8...',
  })
  tokenHashPrefix!: string;

  @ApiProperty({
    example: '2024-01-15T10:30:00.000Z',
    description: 'When the token was issued',
  })
  issuedAt!: Date;

  @ApiProperty({
    example: '2024-01-22T10:30:00.000Z',
    description: 'When the token expires',
  })
  expiresAt!: Date;

  @ApiProperty({
    example: '2024-01-15T11:00:00.000Z',
    description: 'When the token was consumed (rotated)',
    nullable: true,
  })
  consumedAt?: Date | null;

  @ApiProperty({
    format: 'uuid',
    description: 'ID of the token that replaced this one',
    nullable: true,
  })
  replacedById?: string | null;

  @ApiProperty({
    example: '2024-01-15T11:05:00.000Z',
    description:
      'When the token was invalidated (e.g., due to reuse detection)',
    nullable: true,
  })
  invalidatedAt?: Date | null;

  @ApiProperty({
    example: false,
    description: 'Whether token reuse was detected',
  })
  detectedReuse!: boolean;

  @ApiProperty({
    example: true,
    description: 'Whether this is the current active token in the chain',
  })
  current!: boolean;

  @ApiProperty({
    example: false,
    description: 'Whether the token has expired',
  })
  isExpired!: boolean;

  @ApiProperty({
    example: 'active',
    description: 'Human-readable token status',
    enum: ['active', 'consumed', 'invalidated', 'expired', 'reuse_detected'],
  })
  status!: string;
}

/**
 * Response DTO for listing refresh token chains
 */
export class RefreshTokensListResponseDto {
  @ApiProperty({
    type: [RefreshTokenDebugDto],
    description: 'List of refresh tokens matching the query',
  })
  tokens!: RefreshTokenDebugDto[];

  @ApiProperty({
    example: 25,
    description: 'Total number of tokens matching the filter',
  })
  total!: number;

  @ApiProperty({
    example: 50,
    description: 'Number of results per page',
  })
  limit!: number;

  @ApiProperty({
    example: 0,
    description: 'Number of results skipped',
  })
  offset!: number;

  @ApiProperty({
    example: 'Refresh tokens retrieved successfully',
  })
  message!: string;
}

/**
 * Response DTO for token family/chain statistics
 */
export class TokenFamilyStatsDto {
  @ApiProperty({ format: 'uuid', description: 'Token family ID' })
  familyId!: string;

  @ApiProperty({ format: 'uuid', description: 'Session ID' })
  sessionId!: string;

  @ApiProperty({ format: 'uuid', description: 'User/Auth ID' })
  authId!: string;

  @ApiProperty({
    example: 5,
    description: 'Total number of tokens in this family',
  })
  totalTokens!: number;

  @ApiProperty({
    example: 1,
    description: 'Number of current/active tokens',
  })
  activeTokens!: number;

  @ApiProperty({
    example: 3,
    description: 'Number of consumed tokens',
  })
  consumedTokens!: number;

  @ApiProperty({
    example: 1,
    description: 'Number of invalidated tokens',
  })
  invalidatedTokens!: number;

  @ApiProperty({
    example: false,
    description: 'Whether any reuse was detected in this family',
  })
  hasDetectedReuse!: boolean;

  @ApiProperty({
    example: '2024-01-15T10:30:00.000Z',
    description: 'When the first token in the family was issued',
  })
  firstIssuedAt!: Date;

  @ApiProperty({
    example: '2024-01-15T12:45:00.000Z',
    description: 'When the last token in the family was issued',
  })
  lastIssuedAt!: Date;
}

/**
 * Query parameters for bulk token revocation
 */
export class RevokeTokensQueryDto {
  @ApiProperty({
    description: 'Revoke all tokens for this user/auth ID',
    format: 'uuid',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  authId?: string;

  @ApiProperty({
    description: 'Revoke all tokens for this session ID',
    format: 'uuid',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  sessionId?: string;

  @ApiProperty({
    description: 'Revoke all tokens in this family/chain',
    format: 'uuid',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  familyId?: string;

  @ApiProperty({
    description: 'Whether to revoke only active tokens',
    example: true,
    required: false,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  onlyActive?: boolean = true;
}

/**
 * Response DTO for token revocation operations
 */
export class TokenRevocationResponseDto {
  @ApiProperty({
    example: 5,
    description: 'Number of tokens revoked',
  })
  revokedCount!: number;

  @ApiProperty({
    example: ['uuid-1', 'uuid-2'],
    description: 'IDs of revoked tokens',
  })
  revokedTokenIds!: string[];

  @ApiProperty({
    example: 'Tokens revoked successfully',
  })
  message!: string;
}
