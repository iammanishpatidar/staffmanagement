import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, IsNull } from 'typeorm';
import {
  Auth,
  UserRole,
  DeviceInfo,
  Session,
  RefreshToken,
  UsersProfile,
} from '@acme/database';
import { JwtService } from '@nestjs/jwt';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcrypt';
import type { GoogleUserDto } from './dto/google-auth.dto.js';

type AuthMeta = {
  deviceSignature: string;
  userAgent: string;
  ip: string;
  deviceLabel?: string;
};

type OAuthProvider = 'google' | 'facebook' | 'github' | 'apple';

interface OAuthUser {
  email: string;
  firstName: string;
  lastName?: string;
  picture?: string;
  providerId: string;
}

@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);

  constructor(
    @InjectRepository(Auth) private readonly authRepo: Repository<Auth>,
    @InjectRepository(DeviceInfo)
    private readonly deviceRepo: Repository<DeviceInfo>,
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepo: Repository<RefreshToken>,
    @InjectRepository(UsersProfile)
    private readonly userProfileRepo: Repository<UsersProfile>,
    private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Handle Google OAuth authentication
   */
  async handleGoogleAuth(googleUser: GoogleUserDto, meta: AuthMeta) {
    return this.handleOAuthProvider(
      {
        email: googleUser.email,
        firstName: googleUser.firstName,
        lastName: googleUser.lastName,
        picture: googleUser.picture,
        providerId: googleUser.accessToken || '',
      },
      'google',
      meta,
    );
  }

  /**
   * Generic OAuth provider handler
   */
  private async handleOAuthProvider(
    oauthUser: OAuthUser,
    provider: OAuthProvider,
    meta: AuthMeta,
  ) {
    try {
      this.validateOAuthUser(oauthUser);

      // Check if user exists by email or OAuth provider ID
      let user = await this.findExistingUser(
        oauthUser.email,
        provider,
        oauthUser.providerId,
      );

      const now = new Date();

      if (!user) {
        user = await this.createOAuthUser(oauthUser, provider);
      } else {
        user = await this.updateExistingUser(user, oauthUser, provider);
      }

      // Handle device and session management
      const device = await this.manageDevice(user.id, meta, now);
      const { session, accessToken, refreshToken, expiresAt } =
        await this.createSession(user, device, meta, now);

      this.logger.log(
        `OAuth login successful for user ${user.email} via ${provider}`,
      );

      return {
        id: user.id,
        email: user.email,
        isVerified: user.isVerified,
        role: user.role,
        accessToken,
        refreshToken,
        sessionId: session.id,
        deviceId: device.id,
        expiresAt,
        message: `${provider.charAt(0).toUpperCase() + provider.slice(1)} authentication successful`,
      };
    } catch (error) {
      this.logger.error(`OAuth error for ${provider}:`, error);
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(
        `${provider.charAt(0).toUpperCase() + provider.slice(1)} authentication failed`,
      );
    }
  }

  /**
   * Validate OAuth user data
   */
  private validateOAuthUser(user: OAuthUser): void {
    if (!user.email || !user.firstName) {
      throw new BadRequestException(
        'Invalid OAuth user data: missing email or firstName',
      );
    }

    if (!user.providerId) {
      throw new BadRequestException(
        'Invalid OAuth user data: missing provider ID',
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(user.email)) {
      throw new BadRequestException('Invalid email format');
    }
  }

  /**
   * Find existing user by email or OAuth provider
   */
  private async findExistingUser(
    email: string,
    provider: OAuthProvider,
    providerId: string,
  ): Promise<Auth | null> {
    return this.authRepo
      .createQueryBuilder('auth')
      .where('auth.email = :email', { email })
      .andWhere('auth.deleted_at IS NULL')
      .andWhere(
        '(auth.oauth_provider = :provider OR auth.oauth_provider IS NULL OR auth.oauth_provider_id = :providerId)',
        { provider, providerId },
      )
      .getOne();
  }

  /**
   * Create new OAuth user
   */
  private async createOAuthUser(
    userData: OAuthUser,
    provider: OAuthProvider,
  ): Promise<Auth> {
    return this.dataSource.transaction(async (manager) => {
      // ✅ Create auth record (authentication data only)
      const newUser = manager.create(Auth, {
        email: userData.email,
        oauthProvider: provider,
        oauthProviderId: userData.providerId,
        isVerified: true, // OAuth users are pre-verified
        passwordHash: null, // No password for OAuth users
        role: UserRole.STUDENT,
      });

      await manager.save(newUser);

      // ✅ Create user profile (profile data - single source of truth)
      const profile = manager.create(UsersProfile, {
        authId: newUser.id,
        firstName: userData.firstName,
        lastName: userData.lastName || 'Unknown',
        avatarUrl: userData.picture || null,
      });

      await manager.save(profile);

      return newUser;
    });
  }

  /**
   * Update existing user with OAuth info
   */
  private async updateExistingUser(
    user: Auth,
    userData: OAuthUser,
    provider: OAuthProvider,
  ): Promise<Auth> {
    // ✅ Update ONLY auth table (OAuth provider info only)
    if (!user.oauthProvider) {
      await this.authRepo.update(user.id, {
        oauthProvider: provider,
        oauthProviderId: userData.providerId,
      });
    }

    // ✅ Update user profile (profile data - single source of truth)
    const existingProfile = await this.userProfileRepo.findOne({
      where: { authId: user.id },
    });

    if (existingProfile) {
      await this.userProfileRepo.update(existingProfile.id, {
        firstName: userData.firstName || existingProfile.firstName,
        lastName: userData.lastName || existingProfile.lastName || 'Unknown',
        avatarUrl: userData.picture || existingProfile.avatarUrl,
      });
    } else {
      // ✅ Create profile if it doesn't exist (safety measure)
      await this.userProfileRepo.save({
        authId: user.id,
        firstName: userData.firstName,
        lastName: userData.lastName || 'Unknown',
        avatarUrl: userData.picture || null,
      });
    }

    return user;
  }

  /**
   * Manage device information
   */
  private async manageDevice(
    authId: string,
    meta: AuthMeta,
    now: Date,
  ): Promise<DeviceInfo> {
    const ua = (meta.userAgent || 'unknown').slice(0, 500);
    const ip = meta.ip ?? null;

    let device = await this.deviceRepo.findOne({
      where: [
        { authId, userAgent: ua, ipAddress: ip || undefined },
        { authId, userAgent: ua, ipAddress: IsNull() },
      ],
    });

    if (device) {
      await this.deviceRepo.update(
        { id: device.id },
        {
          deviceLabel: meta.deviceLabel?.trim() || device.deviceLabel,
          lastActive: now,
        },
      );
    } else {
      device = await this.deviceRepo.save({
        authId,
        userAgent: ua,
        ipAddress: ip,
        deviceLabel: meta.deviceLabel?.trim() || null,
        isTrusted: false,
        registeredAt: now,
        lastActive: now,
      });
    }

    return device;
  }

  /**
   * Create session and tokens
   */
  private async createSession(
    user: Auth,
    device: DeviceInfo,
    meta: AuthMeta,
    now: Date,
  ) {
    return this.dataSource.transaction(async (trx) => {
      const session = trx.create(Session, {
        authId: user.id,
        deviceId: device.id,
        ipAddress: meta.ip ?? null,
        userAgent: (meta.userAgent || 'unknown').slice(0, 500),
        createdAt: now,
        lastSeenAt: now,
      });
      await trx.save(session);

      const payload = {
        sub: user.id,
        email: user.email,
        role: user.role,
        sessionId: session.id,
      };
      const accessToken = this.jwtService.sign(payload);

      const decoded: any = this.jwtService.decode(accessToken);
      const expiresAt = decoded?.exp
        ? new Date(decoded.exp * 1000).toISOString()
        : new Date(Date.now() + 15 * 60 * 1000).toISOString();

      const rtValue = globalThis.crypto?.randomUUID?.() ?? uuidv4();
      const rtHash = await bcrypt.hash(rtValue, 12);
      const rtExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const rt = trx.create(RefreshToken, {
        familyId: globalThis.crypto?.randomUUID?.() ?? uuidv4(),
        sessionId: session.id,
        authId: user.id,
        tokenHash: rtHash,
        expiresAt: rtExpiresAt,
        current: true,
      });
      await trx.save(rt);

      await trx.update(Auth, { id: user.id }, { lastLogin: now });

      return {
        session,
        accessToken,
        refreshToken: rtValue,
        expiresAt,
      };
    });
  }

  /**
   * Check if user can link OAuth account
   */
  async canLinkOAuthAccount(
    email: string,
    provider: OAuthProvider,
  ): Promise<boolean> {
    const user = await this.authRepo.findOne({
      where: { email, deletedAt: IsNull() },
    });

    if (!user) return true; // Can create new account

    // Can link if user doesn't have OAuth provider set or has different provider
    return !user.oauthProvider || user.oauthProvider !== provider;
  }

  /**
   * Get OAuth user statistics
   */
  async getOAuthStats(): Promise<{ provider: string; count: number }[]> {
    const stats = await this.authRepo
      .createQueryBuilder('auth')
      .select('auth.oauth_provider', 'provider')
      .addSelect('COUNT(*)', 'count')
      .where('auth.oauth_provider IS NOT NULL')
      .andWhere('auth.deleted_at IS NULL')
      .groupBy('auth.oauth_provider')
      .getRawMany();

    return stats.map((stat) => ({
      provider: stat.provider || 'unknown',
      count: parseInt(stat.count, 10),
    }));
  }
}
