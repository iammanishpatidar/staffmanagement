import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Auth } from '@acme/database';
import { CacheService } from '../../../../backend/src/common/cache/cache.service.js';

/**
 * JWT Strategy for Passport
 *
 * Validates JWT tokens and attaches user to request.
 * Used by JwtAuthGuard.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    @InjectRepository(Auth)
    private authRepo: Repository<Auth>,
    private cacheService: CacheService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') || 'your-secret-key',
    });
  }

  /**
   * Validate JWT payload and return user
   *
   * @param payload - Decoded JWT payload
   * @returns User object to attach to request
   */
  async validate(payload: any) {
    const userId = payload.sub;
    const cacheKey = `auth:${userId}:profile`;

    // Try to get user from cache first
    const cachedUser = await this.cacheService.get(cacheKey);
    if (cachedUser) {
      return cachedUser;
    }

    // Cache miss - fetch from database
    const user = await this.authRepo.findOne({
      where: { id: userId },
      select: ['id', 'email', 'role', 'isVerified'],
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (!user.isVerified) {
      throw new UnauthorizedException('Email not verified');
    }

    const userData = {
      id: user.id,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
    };

    // Cache user data for 15 minutes
    await this.cacheService.set(cacheKey, userData, 900);

    return userData;
  }
}
