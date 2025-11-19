import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import { RefreshToken } from '@acme/database';
import {
  GetRefreshTokensQueryDto,
  RefreshTokenDebugDto,
  RefreshTokensListResponseDto,
  TokenFamilyStatsDto,
  RevokeTokensQueryDto,
  TokenRevocationResponseDto,
} from './token.dto.js';

@Injectable()
export class TokenService {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
  ) {}

  /**
   * Retrieve refresh tokens with filtering and pagination
   * Admin/dev debug endpoint to inspect token chains
   */
  async getRefreshTokens(
    query: GetRefreshTokensQueryDto,
  ): Promise<RefreshTokensListResponseDto> {
    const {
      authId,
      sessionId,
      familyId,
      includeInvalidated = false,
      includeConsumed = false,
      onlyDetectedReuse = false,
      limit = 50,
      offset = 0,
    } = query;

    // Build the query
    const queryBuilder = this.refreshTokenRepository
      .createQueryBuilder('rt')
      .orderBy('rt.issuedAt', 'DESC');

    // Apply filters
    if (authId) {
      queryBuilder.andWhere('rt.auth_id = :authId', { authId });
    }

    if (sessionId) {
      queryBuilder.andWhere('rt.session_id = :sessionId', { sessionId });
    }

    if (familyId) {
      queryBuilder.andWhere('rt.family_id = :familyId', { familyId });
    }

    // Filter out invalidated tokens unless explicitly included
    if (!includeInvalidated) {
      queryBuilder.andWhere('rt.invalidated_at IS NULL');
    }

    // Filter out consumed tokens unless explicitly included
    if (!includeConsumed) {
      queryBuilder.andWhere('rt.consumed_at IS NULL');
    }

    // Show only tokens with detected reuse
    if (onlyDetectedReuse) {
      queryBuilder.andWhere('rt.detected_reuse = :detectedReuse', {
        detectedReuse: true,
      });
    }

    // Get total count before pagination
    const total = await queryBuilder.getCount();

    // Apply pagination
    queryBuilder.skip(offset).take(limit);

    // Execute query
    const tokens = await queryBuilder.getMany();

    // Transform entities to DTOs
    const tokenDtos = tokens.map((token) => this.mapToDebugDto(token));

    return {
      tokens: tokenDtos,
      total,
      limit,
      offset,
      message: `Retrieved ${tokenDtos.length} refresh token(s)`,
    };
  }

  /**
   * Get detailed information about a specific token family (rotation chain)
   */
  async getTokenFamilyStats(familyId: string): Promise<TokenFamilyStatsDto> {
    // Verify the family exists
    const familyTokens = await this.refreshTokenRepository.find({
      where: { familyId },
      order: { issuedAt: 'ASC' },
    });

    if (familyTokens.length === 0) {
      throw new NotFoundException(`No tokens found for family ID: ${familyId}`);
    }

    // Calculate statistics
    const activeTokens = familyTokens.filter((t) => t.current).length;
    const consumedTokens = familyTokens.filter((t) => t.consumedAt).length;
    const invalidatedTokens = familyTokens.filter(
      (t) => t.invalidatedAt,
    ).length;
    const hasDetectedReuse = familyTokens.some((t) => t.detectedReuse);

    const firstToken = familyTokens[0];
    const lastToken = familyTokens[familyTokens.length - 1];

    return {
      familyId,
      sessionId: firstToken.sessionId,
      authId: firstToken.authId,
      totalTokens: familyTokens.length,
      activeTokens,
      consumedTokens,
      invalidatedTokens,
      hasDetectedReuse,
      firstIssuedAt: firstToken.issuedAt,
      lastIssuedAt: lastToken.issuedAt,
    };
  }

  /**
   * Get all tokens in a family (rotation chain) in chronological order
   */
  async getTokenChain(familyId: string): Promise<RefreshTokenDebugDto[]> {
    const tokens = await this.refreshTokenRepository.find({
      where: { familyId },
      order: { issuedAt: 'ASC' },
    });

    if (tokens.length === 0) {
      throw new NotFoundException(`No tokens found for family ID: ${familyId}`);
    }

    return tokens.map((token) => this.mapToDebugDto(token));
  }

  /**
   * Get a single token by ID (for detailed inspection)
   */
  async getTokenById(tokenId: string): Promise<RefreshTokenDebugDto> {
    const token = await this.refreshTokenRepository.findOne({
      where: { id: tokenId },
    });

    if (!token) {
      throw new NotFoundException(`Token not found with ID: ${tokenId}`);
    }

    return this.mapToDebugDto(token);
  }

  /**
   * Map RefreshToken entity to RefreshTokenDebugDto
   * @private
   */
  private mapToDebugDto(token: RefreshToken): RefreshTokenDebugDto {
    const status = this.getTokenStatus(token);

    return {
      id: token.id,
      familyId: token.familyId,
      sessionId: token.sessionId,
      authId: token.authId,
      tokenHashPrefix: this.truncateHash(token.tokenHash),
      issuedAt: token.issuedAt,
      expiresAt: token.expiresAt,
      consumedAt: token.consumedAt,
      replacedById: token.replacedById,
      invalidatedAt: token.invalidatedAt,
      detectedReuse: token.detectedReuse,
      current: token.current,
      isExpired: token.isExpired,
      status,
    };
  }

  /**
   * Get human-readable status for a token
   * @private
   */
  private getTokenStatus(token: RefreshToken): string {
    if (token.detectedReuse) {
      return 'reuse_detected';
    }
    if (token.invalidatedAt) {
      return 'invalidated';
    }
    if (token.consumedAt) {
      return 'consumed';
    }
    if (token.isExpired) {
      return 'expired';
    }
    if (token.current) {
      return 'active';
    }
    return 'inactive';
  }

  /**
   * Truncate token hash for safe display (first 16 chars + ellipsis)
   * Never expose full hash in debug endpoints
   * @private
   */
  private truncateHash(hash: string): string {
    const prefixLength = 16;
    return hash.length > prefixLength
      ? `${hash.substring(0, prefixLength)}...`
      : hash;
  }

  /**
   * Get summary statistics across all tokens (global overview)
   */
  async getGlobalStats(): Promise<{
    totalTokens: number;
    activeTokens: number;
    consumedTokens: number;
    invalidatedTokens: number;
    tokensWithReuse: number;
    uniqueFamilies: number;
    uniqueSessions: number;
  }> {
    const [
      totalTokens,
      activeTokens,
      consumedTokens,
      invalidatedTokens,
      tokensWithReuse,
    ] = await Promise.all([
      this.refreshTokenRepository.count(),
      this.refreshTokenRepository.count({ where: { current: true } }),
      this.refreshTokenRepository
        .createQueryBuilder('rt')
        .where('rt.consumed_at IS NOT NULL')
        .getCount(),
      this.refreshTokenRepository
        .createQueryBuilder('rt')
        .where('rt.invalidated_at IS NOT NULL')
        .getCount(),
      this.refreshTokenRepository.count({ where: { detectedReuse: true } }),
    ]);

    // Count unique families and sessions
    const uniqueFamiliesResult = await this.refreshTokenRepository
      .createQueryBuilder('rt')
      .select('COUNT(DISTINCT rt.family_id)', 'count')
      .getRawOne();

    const uniqueSessionsResult = await this.refreshTokenRepository
      .createQueryBuilder('rt')
      .select('COUNT(DISTINCT rt.session_id)', 'count')
      .getRawOne();

    return {
      totalTokens,
      activeTokens,
      consumedTokens,
      invalidatedTokens,
      tokensWithReuse,
      uniqueFamilies: parseInt(uniqueFamiliesResult?.count || '0'),
      uniqueSessions: parseInt(uniqueSessionsResult?.count || '0'),
    };
  }

  /**
   * Revoke a specific refresh token by ID
   * This will also invalidate all descendant tokens in the chain
   */
  async revokeToken(tokenId: string): Promise<TokenRevocationResponseDto> {
    // Find the token and its chain
    const token = await this.refreshTokenRepository.findOne({
      where: { id: tokenId },
    });

    if (!token) {
      throw new NotFoundException(`Token not found with ID: ${tokenId}`);
    }

    // Get all tokens in the chain that were issued after this one
    const descendantTokens = await this.refreshTokenRepository.find({
      where: {
        familyId: token.familyId,
        issuedAt: MoreThan(token.issuedAt),
      },
    });

    const now = new Date();
    const tokensToRevoke = [token, ...descendantTokens];

    // Mark all tokens as invalidated
    await Promise.all(
      tokensToRevoke.map(async (t) => {
        t.invalidate(now);
        t.current = false;
        return this.refreshTokenRepository.save(t);
      }),
    );

    return {
      revokedCount: tokensToRevoke.length,
      revokedTokenIds: tokensToRevoke.map((t) => t.id),
      message: `Token and ${descendantTokens.length} descendant(s) revoked`,
    };
  }

  /**
   * Bulk revoke tokens based on query parameters
   */
  async revokeTokens(
    query: RevokeTokensQueryDto,
  ): Promise<TokenRevocationResponseDto> {
    const { authId, sessionId, familyId, onlyActive = true } = query;

    // Require at least one filter
    if (!authId && !sessionId && !familyId) {
      throw new BadRequestException(
        'At least one filter (authId, sessionId, or familyId) is required',
      );
    }

    // Build query
    const queryBuilder = this.refreshTokenRepository.createQueryBuilder('rt');

    if (authId) {
      queryBuilder.andWhere('rt.auth_id = :authId', { authId });
    }

    if (sessionId) {
      queryBuilder.andWhere('rt.session_id = :sessionId', { sessionId });
    }

    if (familyId) {
      queryBuilder.andWhere('rt.family_id = :familyId', { familyId });
    }

    // Only revoke active tokens if specified
    if (onlyActive) {
      queryBuilder
        .andWhere('rt.current = :current', { current: true })
        .andWhere('rt.invalidated_at IS NULL')
        .andWhere('rt.consumed_at IS NULL');
    }

    // Get tokens to revoke
    const tokensToRevoke = await queryBuilder.getMany();

    if (tokensToRevoke.length === 0) {
      return {
        revokedCount: 0,
        revokedTokenIds: [],
        message: 'No matching active tokens found to revoke',
      };
    }

    // Mark all tokens as invalidated
    const now = new Date();
    await Promise.all(
      tokensToRevoke.map(async (token) => {
        token.invalidate(now);
        token.current = false;
        return this.refreshTokenRepository.save(token);
      }),
    );

    // Build response message
    let message = `Revoked ${tokensToRevoke.length} token(s)`;
    if (authId) message += ` for user ${authId}`;
    if (sessionId) message += ` in session ${sessionId}`;
    if (familyId) message += ` from family ${familyId}`;

    return {
      revokedCount: tokensToRevoke.length,
      revokedTokenIds: tokensToRevoke.map((t) => t.id),
      message,
    };
  }
}
