import {
  ConflictException,
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  SignUpDto,
  SignUpResponseDto,
  VerifyEmailResponseDto,
  LoginDto,
  LoginResponseDto,
  LogoutDto,
  RefreshTokenDto,
  RefreshTokenResponseDto,
  ChangeEmailDto,
  ChangeEmailResponseDto,
  VerifyEmailChangeDto,
  VerifyEmailChangeResponseDto,
} from './dto/auth.dto.js';
import {
  Auth,
  UserRole,
  DeviceInfo,
  OtpCode,
  OtpPurpose,
  Session,
  RefreshToken,
  UsersProfile,
  Organization,
  PasswordReset,
} from '@acme/database';
import {
  Repository,
  DataSource,
  IsNull,
  MoreThan,
  EntityManager,
} from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { MailService } from '../mail/mail.service.js';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { v4 as uuidv4 } from 'uuid';
import { OrgSignUpDto } from './dto/org-signup.dto.js';
import { uploadBufferToS3 } from '../../common/s3.util.js';
import {
  ForgotPasswordDto,
  ForgotPasswordResponseDto,
  VerifyResetTokenDto,
  VerifyResetTokenResponseDto,
  ResetPasswordDto,
  ResetPasswordResponseDto,
} from './dto/password-reset.dto.js';
import type { GoogleUserDto } from './dto/google-auth.dto.js';
import { OAuthService } from './oauth.service.js';

type SignUpMeta = {
  deviceSignature: any;
  userAgent: string;
  ip: string | null;
};

type AuthMeta = {
  deviceSignature: string;
  userAgent: string;
  ip: string;
  deviceLabel?: string;
};

type SessionDeviceContext = {
  userAgent?: string | null;
  ip?: string | null;
  deviceLabel?: string | null;
};

type SessionTokenBundle = {
  deviceId: string;
  session: Session;
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAtIso: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Auth) private readonly authRepo: Repository<Auth>,
    @InjectRepository(OtpCode) private readonly otpRepo: Repository<OtpCode>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepo: Repository<RefreshToken>,
    @InjectRepository(UsersProfile)
    private readonly userProfileRepo: Repository<UsersProfile>,
    @InjectRepository(Organization)
    private readonly orgRepo: Repository<Organization>,
    private readonly jwtService: JwtService,
    private readonly mail: MailService,
    @InjectRepository(PasswordReset)
    private readonly passwordResetRepo: Repository<PasswordReset>,
    private readonly oauthService: OAuthService,
  ) {}

  private static readonly OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
  private static readonly RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
  private static readonly PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 60 minutes
  private static readonly PASSWORD_RESET_RATE_LIMIT_MS = 15 * 60 * 1000; // 15 minutes

  // Generate a 6-digit numeric OTP as string
  private generateOtp(): string {
    const n = Math.floor(100000 + Math.random() * 900000);
    return String(n);
  }

  // Additional safety checks beyond DTO (defense-in-depth)
  private isSafePassword(pw: string): boolean {
    return (
      typeof pw === 'string' &&
      pw.length >= 8 &&
      /[A-Za-z]/.test(pw) &&
      /\d/.test(pw)
    );
  }

  private normalizeUserAgent(userAgent?: string | null): string {
    const candidate =
      typeof userAgent === 'string' && userAgent.trim().length > 0
        ? userAgent
        : 'unknown';
    return candidate.slice(0, 500);
  }

  private normalizeDeviceLabel(label?: string | null): string | null {
    if (typeof label !== 'string') {
      return null;
    }
    const trimmed = label.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private async createSessionWithTokens(
    manager: EntityManager,
    user: Pick<Auth, 'id' | 'email' | 'role'>,
    context: SessionDeviceContext,
  ): Promise<SessionTokenBundle> {
    const ua = this.normalizeUserAgent(context.userAgent);
    const ip = context.ip ?? null;
    const normalizedLabel = this.normalizeDeviceLabel(context.deviceLabel);
    const now = new Date();

    const deviceRepo = manager.getRepository(DeviceInfo);
    const sessionRepo = manager.getRepository(Session);
    const refreshTokenRepo = manager.getRepository(RefreshToken);

    const existingDevice = await deviceRepo.findOne({
      where: [
        {
          authId: user.id,
          userAgent: ua,
          ipAddress: ip ?? undefined,
        },
        {
          authId: user.id,
          userAgent: ua,
          ipAddress: IsNull(),
        },
      ],
    });

    let deviceId: string;
    if (existingDevice) {
      await deviceRepo.update(
        { id: existingDevice.id },
        {
          deviceLabel:
            normalizedLabel !== null
              ? normalizedLabel
              : (existingDevice.deviceLabel ?? null),
          lastActive: now,
        },
      );
      deviceId = existingDevice.id;
    } else {
      const deviceEntity = deviceRepo.create({
        authId: user.id,
        userAgent: ua,
        ipAddress: ip,
        deviceLabel: normalizedLabel,
        isTrusted: false,
        lastActive: now,
      });
      const savedDevice = await deviceRepo.save(deviceEntity);
      deviceId = savedDevice.id;
    }

    const session = sessionRepo.create({
      authId: user.id,
      deviceId,
      ipAddress: ip,
      userAgent: ua,
      createdAt: now,
      lastSeenAt: now,
    });
    await sessionRepo.save(session);

    const organization = await manager.findOne(Organization, {
      where: { authId: user.id },
      select: ['id'],
    });

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      sessionId: session.id,
      organizationId: organization?.id ?? null,
    };

    const accessToken = this.jwtService.sign(payload);
    const decoded: any = this.jwtService.decode(accessToken);
    const accessTokenExpiresAtIso = decoded?.exp
      ? new Date(decoded.exp * 1000).toISOString()
      : new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const refreshTokenValue = globalThis.crypto?.randomUUID?.() ?? uuidv4();
    const refreshTokenHash = await bcrypt.hash(refreshTokenValue, 12);
    const refreshTokenEntity = refreshTokenRepo.create({
      familyId: globalThis.crypto?.randomUUID?.() ?? uuidv4(),
      sessionId: session.id,
      authId: user.id,
      tokenHash: refreshTokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      current: true,
    });
    await refreshTokenRepo.save(refreshTokenEntity);

    await manager.update(Auth, { id: user.id }, { lastLogin: now });

    return {
      deviceId,
      session,
      accessToken,
      refreshToken: refreshTokenValue,
      accessTokenExpiresAtIso,
    };
  }

  async signUp(
    signUpDto: SignUpDto,
    deviceInfo: SignUpMeta,
  ): Promise<SignUpResponseDto> {
    const existing = await this.authRepo.findOne({
      where: { email: signUpDto.email },
      withDeleted: false,
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }
    if (!this.isSafePassword(signUpDto.password)) {
      throw new BadRequestException(
        'Password is too weak. Use at least 8 characters with letters and numbers.',
      );
    }

    const result = await this.dataSource.transaction(async (manager) => {
      const user = manager.create(Auth, {
        email: signUpDto.email,
        passwordHash: signUpDto.password,
        role: signUpDto.role ?? UserRole.STUDENT,
      });
      await manager.save(user);

      // Create user profile
      const profile = manager.create(UsersProfile, {
        authId: user.id,
        organizationId: signUpDto.organizationId ?? null,
        firstName: signUpDto.firstName,
        lastName: signUpDto.lastName,
        avatarUrl: null,
      });
      await manager.save(profile);

      const device = manager.create(DeviceInfo, {
        authId: user.id,
        userAgent: (deviceInfo.userAgent || 'unknown').slice(0, 500),
        ipAddress: deviceInfo.ip || null,
        deviceLabel: signUpDto.deviceLabel?.trim() || null,
        isTrusted: false,
      });
      await manager.save(device);

      await manager
        .createQueryBuilder()
        .update(OtpCode)
        .set({ usedAt: () => 'NOW()' })
        .where('auth_id = :authId', { authId: user.id })
        .andWhere('purpose = :purpose', {
          purpose: OtpPurpose.EMAIL_VERIFICATION,
        })
        .andWhere('used_at IS NULL')
        .execute();

      const plainOtp = this.generateOtp(); // e.g. "539214"
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      const otp = manager.create(OtpCode, {
        authId: user.id,
        purpose: OtpPurpose.EMAIL_VERIFICATION,
        codeHash: plainOtp,
        expiresAt,
        attemptsLeft: 5,
      });
      await manager.save(otp);

      await this.mail.sendStudentEmailVerification(signUpDto.email, plainOtp);

      return { user, deviceId: device.id, profile };
    });

    const response: SignUpResponseDto = {
      id: result.user.id,
      email: result.user.email,
      firstName: result.profile.firstName,
      lastName: result.profile.lastName,
      isVerified: false,
      deviceId: result.deviceId,
      message:
        'Account created. Please verify your email with the OTP sent to you.',
    };

    return response;
  }

  async verifyEmail(
    email: string,
    otp: string,
    context: SessionDeviceContext = {},
  ): Promise<VerifyEmailResponseDto> {
    const user = await this.authRepo.findOne({
      where: { email },
      withDeleted: false,
    });
    if (!user) throw new NotFoundException('User not found');

    const otpCode = await this.otpRepo
      .createQueryBuilder('o')
      .where('o.authId = :authId', { authId: user.id })
      .andWhere('o.purpose = :purpose', {
        purpose: OtpPurpose.EMAIL_VERIFICATION,
      })
      .andWhere('o.usedAt IS NULL')
      .orderBy('o.createdAt', 'DESC')
      .addSelect('o.codeHash')
      .getOne();

    if (!otpCode) throw new NotFoundException('OTP not found or already used');

    if (new Date() > otpCode.expiresAt) {
      await this.otpRepo.update({ id: otpCode.id }, { usedAt: () => 'NOW()' });
      throw new BadRequestException('OTP expired');
    }

    const ok = await bcrypt.compare(otp, otpCode.codeHash);
    if (!ok) {
      if (otpCode.attemptsLeft > 0) {
        await this.otpRepo.decrement({ id: otpCode.id }, 'attemptsLeft', 1);
      }
      const left = Math.max(otpCode.attemptsLeft - 1, 0);
      throw new BadRequestException(`Invalid OTP. Attempts left: ${left}`);
    }

    const sessionBundle = await this.dataSource.transaction(async (manager) => {
      await manager.update(
        OtpCode,
        { id: otpCode.id },
        { usedAt: () => 'NOW()' },
      );
      await manager.update(Auth, { id: user.id }, { isVerified: true });

      return this.createSessionWithTokens(manager, user, context);
    });

    user.isVerified = true;

    try {
      if (user.role === UserRole.STUDENT) {
        const userProfile = await this.userProfileRepo.findOne({
          where: { authId: user.id },
        });

        if (userProfile) {
          await this.mail.sendStudentWelcomeEmail(
            user.email,
            userProfile.firstName,
            userProfile.lastName,
          );
        }
      } else if (user.role === UserRole.ADMIN) {
        const organization = await this.orgRepo.findOne({
          where: { authId: user.id },
        });

        if (organization) {
          await this.mail.sendOrganizationWelcomeEmail(
            user.email,
            organization.name,
          );
        }
      }
    } catch (error) {
      console.warn('Failed to send welcome email:', error);
    }

    return {
      id: user.id,
      email: user.email,
      isVerified: true,
      role: user.role,
      accessToken: sessionBundle.accessToken,
      refreshToken: sessionBundle.refreshToken,
      sessionId: sessionBundle.session.id,
      deviceId: sessionBundle.deviceId,
      expiresAt: sessionBundle.accessTokenExpiresAtIso,
      message: 'Email verified successfully',
    };
  }

  async requestOtp(
    email: string,
    purpose: OtpPurpose,
  ): Promise<{ message: string }> {
    const user = await this.authRepo.findOne({
      where: { email },
      withDeleted: false,
    });

    const hideUserExistence =
      purpose === OtpPurpose.PASSWORD_RESET ||
      purpose === OtpPurpose.LOGIN_VERIFICATION;

    if (!user) {
      return {
        message: hideUserExistence
          ? 'If an account exists, a code has been sent'
          : 'User not found',
      };
    }

    if (purpose === OtpPurpose.EMAIL_VERIFICATION && user.isVerified) {
      return { message: 'Email already verified' };
    }
    const latest = await this.otpRepo
      .createQueryBuilder('o')
      .where('o.authId = :authId', { authId: user.id })
      .andWhere('o.purpose = :purpose', { purpose })
      .orderBy('o.createdAt', 'DESC')
      .getOne();

    if (latest) {
      const ageMs = Date.now() - latest.createdAt.getTime();
      const waitMs = AuthService.RESEND_COOLDOWN_MS - ageMs;
      if (waitMs > 0) {
        throw new BadRequestException(
          `Please wait ${Math.ceil(waitMs / 1000)}s before requesting another code.`,
        );
      }
    }

    const plainOtp = this.generateOtp();
    const expiresAt = new Date(Date.now() + AuthService.OTP_TTL_MS);
    await this.dataSource.transaction(async (m) => {
      await m
        .createQueryBuilder()
        .update(OtpCode)
        .set({ usedAt: () => 'NOW()' })
        .where('auth_id = :authId', { authId: user.id })
        .andWhere('purpose = :purpose', { purpose })
        .andWhere('used_at IS NULL')
        .execute();

      const next = m.create(OtpCode, {
        authId: user.id,
        purpose,
        codeHash: plainOtp,
        expiresAt,
        attemptsLeft: 5,
      });
      await m.save(next);
    });
    try {
      await this.sendOtpEmailByPurpose(purpose, user.email, plainOtp);
    } catch {
      console.error('Error sending OTP email', { email, purpose });
    }

    return {
      message: hideUserExistence
        ? 'If an account exists, a code has been sent'
        : 'Verification code sent',
    };
  }

  private async sendOtpEmailByPurpose(
    purpose: OtpPurpose,
    to: string,
    otp: string,
  ): Promise<void> {
    switch (purpose) {
      case OtpPurpose.EMAIL_VERIFICATION:
        await this.mail.sendEmailVerification(to, otp);
        break;
      default:
        throw new BadRequestException('Unknown OTP purpose');
    }
  }

  async login(
    loginDto: LoginDto,
    deviceInfo: SignUpMeta,
  ): Promise<LoginResponseDto> {
    // 1) Find user (incl. passwordHash)
    const user = await this.authRepo
      .createQueryBuilder('u')
      .where('u.email = :email', { email: loginDto.email })
      .andWhere('u.deletedAt IS NULL')
      .addSelect('u.passwordHash')
      .getOne();

    if (!user || !user.passwordHash) {
      throw new BadRequestException('Invalid email or password');
    }

    const passwordOk = await bcrypt.compare(
      loginDto.password,
      user.passwordHash,
    );
    if (!passwordOk) {
      throw new BadRequestException('Invalid email or password');
    }

    if (!user.isVerified) {
      throw new BadRequestException(
        'Please verify your email before logging in',
      );
    }

    const sessionBundle = await this.dataSource.transaction(async (manager) =>
      this.createSessionWithTokens(manager, user, {
        userAgent: deviceInfo.userAgent,
        ip: deviceInfo.ip,
        deviceLabel: loginDto.deviceLabel ?? null,
      }),
    );

    return {
      id: user.id,
      email: user.email,
      isVerified: user.isVerified,
      role: user.role,
      accessToken: sessionBundle.accessToken,
      refreshToken: sessionBundle.refreshToken,
      sessionId: sessionBundle.session.id,
      deviceId: sessionBundle.deviceId,
      expiresAt: sessionBundle.accessTokenExpiresAtIso,
      message: 'Login successful',
    };
  }

  async logout(dto: LogoutDto): Promise<{ message: string }> {
    const rt = await this.refreshTokenRepo
      .createQueryBuilder('rt')
      .where('rt.sessionId = :sid', { sid: dto.sessionId })
      .andWhere('rt.current = true')
      .andWhere('rt.invalidatedAt IS NULL')
      .andWhere('rt.expiresAt > NOW()')
      .addSelect('rt.tokenHash')
      .getOne();

    await this.dataSource.transaction(async (trx) => {
      let shouldInvalidateFamily = false;

      if (rt && dto.refreshToken) {
        try {
          const match = await bcrypt.compare(dto.refreshToken, rt.tokenHash);
          shouldInvalidateFamily = !!match;
        } catch {
          shouldInvalidateFamily = false;
        }
      }

      await trx
        .createQueryBuilder()
        .update(Session)
        .set({ revokedAt: () => 'NOW()' })
        .where('id = :sid', { sid: dto.sessionId })
        .andWhere('revoked_at IS NULL')
        .execute();

      if (rt && shouldInvalidateFamily) {
        await trx
          .createQueryBuilder()
          .update(RefreshToken)
          .set({
            invalidatedAt: () => 'NOW()',
            current: false,
          })
          .where('family_id = :fid', { fid: rt.familyId })
          .andWhere('invalidated_at IS NULL')
          .execute();
      } else {
        await trx
          .createQueryBuilder()
          .update(RefreshToken)
          .set({
            invalidatedAt: () => 'NOW()',
            current: false,
          })
          .where('session_id = :sid', { sid: dto.sessionId })
          .andWhere('current = true')
          .execute();
      }
    });

    return { message: 'Logged out successfully' };
  }

  async logoutAll(authId: string): Promise<{ message: string }> {
    await this.dataSource.transaction(async (trx) => {
      await trx
        .createQueryBuilder()
        .update(RefreshToken)
        .set({
          invalidatedAt: () => 'NOW()',
          current: false,
        })
        .where('auth_id = :aid', { aid: authId })
        .andWhere('invalidated_at IS NULL')
        .execute();

      await trx
        .createQueryBuilder()
        .update(Session)
        .set({ revokedAt: () => 'NOW()' })
        .where('auth_id = :aid', { aid: authId })
        .andWhere('revoked_at IS NULL')
        .execute();
    });

    return { message: 'Logged out from all devices' };
  }

  async refreshTokens(dto: RefreshTokenDto): Promise<RefreshTokenResponseDto> {
    // Get current refresh token
    const currentToken = await this.refreshTokenRepo
      .createQueryBuilder('rt')
      .where('rt.session_id = :sid', { sid: dto.sessionId })
      .andWhere('rt.current = true')
      .andWhere('rt.invalidated_at IS NULL')
      .andWhere('rt.expires_at > NOW()')
      .addSelect('rt.token_hash')
      .addSelect('rt.family_id')
      .getOne();

    if (!currentToken) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const isValidToken = await bcrypt.compare(
      dto.refreshToken,
      currentToken.tokenHash,
    );
    if (!isValidToken) {
      await this.dataSource.transaction(async (trx) => {
        await trx
          .createQueryBuilder()
          .update(RefreshToken)
          .set({
            invalidatedAt: () => 'NOW()',
            current: false,
          })
          .where('familyId = :fid', { fid: currentToken.familyId })
          .andWhere('invalidatedAt IS NULL')
          .execute();

        await trx
          .createQueryBuilder()
          .update(Session)
          .set({ revokedAt: () => 'NOW()' })
          .where('session.id = :sid', { sid: dto.sessionId })
          .andWhere('revokedAt IS NULL')
          .execute();
      });
      throw new UnauthorizedException(
        'Invalid refresh token - session revoked',
      );
    }

    const user = await this.authRepo.findOne({
      where: { id: currentToken.authId },
      select: ['id', 'email', 'role', 'isVerified'],
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (!user.isVerified) {
      throw new UnauthorizedException('Email not verified');
    }

    const result = await this.dataSource.transaction(async (trx) => {
      await trx
        .createQueryBuilder()
        .update(RefreshToken)
        .set({ current: false })
        .where('refresh_token.id = :id', { id: currentToken.id })
        .execute();

      const rtValue = globalThis.crypto?.randomUUID?.() ?? uuidv4();
      const rtHash = await bcrypt.hash(rtValue, 12);
      const rtExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      const newRt = trx.create(RefreshToken, {
        familyId: currentToken.familyId,
        sessionId: dto.sessionId,
        authId: user.id,
        tokenHash: rtHash,
        expiresAt: rtExpiresAt,
        current: true,
      });
      await trx.save(newRt);

      await trx
        .createQueryBuilder()
        .update(Session)
        .set({ lastSeenAt: () => 'NOW()' })
        .where('session.id = :sid', { sid: dto.sessionId })
        .execute();

      const payload = {
        sub: user.id,
        email: user.email,
        role: user.role,
        sessionId: dto.sessionId,
      };
      const accessToken = this.jwtService.sign(payload);

      const decoded: any = this.jwtService.decode(accessToken);
      const expiresAt = decoded?.exp
        ? new Date(decoded.exp * 1000).toISOString()
        : new Date(Date.now() + 15 * 60 * 1000).toISOString();

      return {
        accessToken,
        refreshToken: rtValue,
        expiresAt,
      };
    });

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      sessionId: dto.sessionId,
      expiresAt: result.expiresAt,
      message: 'Tokens refreshed successfully',
    };
  }

  async organizationSignUp(
    dto: OrgSignUpDto,
    logoFile?: Express.Multer.File,
  ): Promise<{
    organization: {
      id: string;
      name: string;
      slug: string;
      type: string;
      sector: string[];
      website?: string | null;
      logo?: string | null;
    };
    owner: { id: string; email: string };
  }> {
    if (!this.isSafePassword(dto.password)) {
      throw new BadRequestException(
        'Password is too weak. Use at least 8 characters with letters and numbers.',
      );
    }

    const existingUser = await this.authRepo.findOne({
      where: { email: dto.email },
    });
    if (existingUser) {
      throw new ConflictException('An account with this email already exists.');
    }

    // Generate unique slug automatically (adds random number if slug exists)
    const slug = await this.generateUniqueSlug(dto.name);

    let logoUrl: string | null = null;
    if (logoFile) {
      try {
        if (!logoFile.mimetype.startsWith('image/')) {
          throw new BadRequestException('Logo must be an image file.');
        }

        if (logoFile.size > 5 * 1024 * 1024) {
          throw new BadRequestException(
            'Logo file size must be less than 5MB.',
          );
        }

        const uploadResult = await uploadBufferToS3(
          logoFile.buffer,
          {
            folder: 'organization-logos',
            contentType: logoFile.mimetype,
            metadata: {
              originalName: logoFile.originalname,
              uploadedBy: dto.email,
            },
          },
          logoFile.originalname,
        );

        logoUrl = uploadResult.key;
      } catch (error) {
        console.error('Logo upload failed:', error);
        throw new BadRequestException(
          'Failed to upload logo. Please try again.',
        );
      }
    }

    // Hash password before creating the entity
    const passwordHash = await bcrypt.hash(dto.password, 12);

    // Ensure sector is an array (DTO should handle this, but double-check for safety)
    // The DTO transform should convert comma-separated strings to arrays,
    // but in case it doesn't (e.g., multipart/form-data issues), handle it here
    let sectorArray: string[];
    const sectorValue = dto.sector as unknown;
    if (Array.isArray(sectorValue)) {
      sectorArray = sectorValue;
    } else if (typeof sectorValue === 'string') {
      sectorArray = sectorValue
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 0);
    } else {
      sectorArray = [String(sectorValue)];
    }

    if (!sectorArray.length) {
      throw new BadRequestException('At least one sector is required.');
    }

    try {
      const result = await this.dataSource.transaction(async (trx) => {
        const owner = trx.create(Auth, {
          email: dto.email,
          passwordHash: passwordHash,
          role: UserRole.ADMIN,
        });
        await trx.save(owner);

        const org = trx.create(Organization, {
          authId: owner.id,
          type: dto.type,
          name: dto.name,
          slug: slug,
          website: dto.website ?? null,
          sector: sectorArray,
          logo: logoUrl,
        });
        await trx.save(org);

        await trx
          .createQueryBuilder()
          .update(OtpCode)
          .set({ usedAt: () => 'NOW()' })
          .where('auth_id = :authId', { authId: owner.id })
          .andWhere('purpose = :purpose', {
            purpose: OtpPurpose.EMAIL_VERIFICATION,
          })
          .andWhere('used_at IS NULL')
          .execute();

        const plainOtp = this.generateOtp();
        const expiresAt = new Date(Date.now() + AuthService.OTP_TTL_MS);
        const otp = trx.create(OtpCode, {
          authId: owner.id,
          purpose: OtpPurpose.EMAIL_VERIFICATION,
          codeHash: plainOtp,
          expiresAt,
          attemptsLeft: 5,
        });
        await trx.save(otp);
        await this.mail.sendOrganizationEmailVerification(
          owner.email,
          plainOtp,
        );
        return { owner, org };
      });

      return {
        organization: {
          id: result.org.id,
          name: result.org.name,
          slug: result.org.slug,
          type: result.org.type,
          sector: result.org.sector,
          website: result.org.website ?? null,
          logo: result.org.logo ?? null,
        },
        owner: {
          id: result.owner.id,
          email: result.owner.email,
        },
      };
    } catch (error) {
      // Log the error for debugging
      console.error('Organization signup transaction failed:', error);
      // Re-throw to let the exception filter handle it
      throw error;
    }
  }

  /**
   * Generate URL-friendly slug from organization name
   */
  private generateSlugFromName(name: string): string {
    return name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '') // Remove special characters except spaces and hyphens
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .replace(/-{2,}/g, '-') // Replace multiple hyphens with single hyphen
      .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
  }

  /**
   * Generate a unique slug by checking database and appending random numbers if needed
   * @param baseName - The organization name to generate slug from
   * @param maxAttempts - Maximum number of attempts to find unique slug (default: 10)
   * @returns Promise<string> - A unique slug
   */
  private async generateUniqueSlug(
    baseName: string,
    maxAttempts: number = 10,
  ): Promise<string> {
    const baseSlug = this.generateSlugFromName(baseName);
    let slug = baseSlug;
    let attempt = 0;

    while (attempt < maxAttempts) {
      const existingOrg = await this.orgRepo
        .createQueryBuilder('org')
        .where('org.slug = :slug', { slug })
        .getOne();

      if (!existingOrg) {
        return slug; // Found unique slug
      }

      // Slug exists, append random 4-digit number
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      slug = `${baseSlug}-${randomSuffix}`;
      attempt++;
    }

    // Fallback: use timestamp if all attempts failed
    const timestamp = Date.now();
    return `${baseSlug}-${timestamp}`;
  }

  // Forgot Password api's
  async forgotPassword(
    dto: ForgotPasswordDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<ForgotPasswordResponseDto> {
    const successResponse: ForgotPasswordResponseDto = {
      message:
        'If an account with that email exists, you will receive a password reset link shortly.',
    };

    try {
      const user = await this.authRepo.findOne({
        where: { email: dto.email },
        withDeleted: false,
      });

      if (!user) {
        return successResponse;
      }

      const recentReset = await this.passwordResetRepo.findOne({
        where: {
          authId: user.id,
          createdAt: MoreThan(
            new Date(Date.now() - AuthService.PASSWORD_RESET_RATE_LIMIT_MS),
          ),
        },
        order: { createdAt: 'DESC' },
      });

      if (recentReset) {
        const timeLeft = Math.ceil(
          (recentReset.createdAt.getTime() +
            AuthService.PASSWORD_RESET_RATE_LIMIT_MS -
            Date.now()) /
            60000,
        );

        return {
          message:
            'If an account with that email exists, you will receive a password reset link shortly.',
          rateLimitInfo: `You can request another reset in ${timeLeft} minutes.`,
        };
      }

      await this.passwordResetRepo.update(
        {
          authId: user.id,
          usedAt: IsNull(),
        },
        {
          usedAt: () => 'NOW()',
        },
      );

      const token = PasswordReset.generateSecureToken();
      const tokenHash = await PasswordReset.hashToken(token);
      const expiresAt = new Date(
        Date.now() + AuthService.PASSWORD_RESET_TTL_MS,
      );

      const resetRecord = this.passwordResetRepo.create({
        authId: user.id,
        token,
        tokenHash,
        expiresAt,
        ipAddress,
        userAgent: userAgent?.substring(0, 1000),
        attemptsUsed: 0,
        maxAttempts: 3,
      });

      await this.passwordResetRepo.save(resetRecord);

      const userProfile = await this.userProfileRepo.findOne({
        where: { authId: user.id },
      });

      const expiresInMinutes = Math.floor(
        AuthService.PASSWORD_RESET_TTL_MS / 60000,
      );
      await this.mail.sendPasswordResetEmail(
        user.email,
        token,
        expiresInMinutes,
        userProfile?.firstName,
        userProfile?.lastName,
      );

      return successResponse;
    } catch (error) {
      console.error('Error in forgotPassword:', error);
      return successResponse;
    }
  }

  async verifyResetToken(
    dto: VerifyResetTokenDto,
  ): Promise<VerifyResetTokenResponseDto> {
    const resetRecord = await this.passwordResetRepo.findOne({
      where: { token: dto.token },
      relations: ['auth'],
    });

    if (!resetRecord) {
      return { isValid: false };
    }

    if (!resetRecord.isValid()) {
      let reason = 'Token is invalid';
      if (resetRecord.isExpired()) reason = 'Token has expired';
      if (resetRecord.isUsed()) reason = 'Token has already been used';
      if (resetRecord.hasMaxAttemptsReached())
        reason = 'Maximum attempts reached';

      return {
        isValid: false,
        expiryInfo: reason,
      };
    }

    const email = resetRecord.auth.email;
    const maskedEmail = email.charAt(0) + '***@' + email.split('@')[1];
    const minutesLeft = Math.floor(
      (resetRecord.expiresAt.getTime() - Date.now()) / 60000,
    );

    return {
      isValid: true,
      expiryInfo: `Token expires in ${minutesLeft} minutes`,
      email: maskedEmail,
    };
  }

  async resetPassword(
    dto: ResetPasswordDto,
    clientIp?: string,
  ): Promise<ResetPasswordResponseDto> {
    if (!dto.validatePasswordsMatch()) {
      throw new BadRequestException('Passwords do not match');
    }

    if (!this.isSafePassword(dto.newPassword)) {
      throw new BadRequestException(
        'Password must be at least 8 characters long and contain letters and numbers',
      );
    }

    const resetRecord = await this.passwordResetRepo.findOne({
      where: { token: dto.token },
      relations: ['auth'],
      select: {
        id: true,
        authId: true,
        token: true,
        tokenHash: true,
        expiresAt: true,
        usedAt: true,
        attemptsUsed: true,
        maxAttempts: true,
        auth: {
          id: true,
          email: true,
        },
      },
    });

    if (!resetRecord) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const isValidToken = await PasswordReset.verifyToken(
      dto.token,
      resetRecord.tokenHash,
    );
    if (!isValidToken) {
      await this.passwordResetRepo.increment(
        { id: resetRecord.id },
        'attemptsUsed',
        1,
      );
      throw new BadRequestException('Invalid reset token');
    }

    if (!resetRecord.isValid()) {
      let errorMessage = 'Reset token is invalid';
      if (resetRecord.isExpired()) errorMessage = 'Reset token has expired';
      if (resetRecord.isUsed())
        errorMessage = 'Reset token has already been used';
      if (resetRecord.hasMaxAttemptsReached())
        errorMessage = 'Maximum reset attempts reached';

      throw new BadRequestException(errorMessage);
    }

    await this.dataSource.transaction(async (manager) => {
      // Get the user entity to trigger password hashing
      const user = await manager.findOne(Auth, {
        where: { id: resetRecord.authId },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      // Set the new password (will be hashed by entity's normalizeAndHash method)
      user.passwordHash = dto.newPassword;
      await user.normalizeAndHash();
      await manager.save(user);

      await manager.update(
        PasswordReset,
        { id: resetRecord.id },
        {
          usedAt: () => 'NOW()',
          ipAddress: clientIp,
        },
      );

      await manager.update(
        Session,
        { authId: resetRecord.authId, revokedAt: IsNull() },
        { revokedAt: () => 'NOW()' },
      );

      await manager.update(
        RefreshToken,
        { authId: resetRecord.authId, invalidatedAt: IsNull() },
        {
          invalidatedAt: () => 'NOW()',
          current: false,
        },
      );
    });

    return {
      message:
        'Your password has been successfully reset. You can now log in with your new password.',
      shouldRedirectToLogin: true,
    };
  }

  async changeEmail(
    changeEmailDto: ChangeEmailDto,
  ): Promise<ChangeEmailResponseDto> {
    const user = await this.authRepo.findOne({
      where: { email: changeEmailDto.currentEmail },
      withDeleted: false,
      select: ['id', 'email', 'passwordHash'], // Explicitly select passwordHash
    });
    if (!user) throw new NotFoundException('User not found');

    if (!user.passwordHash) {
      throw new BadRequestException(
        'Password authentication not available for OAuth users',
      );
    }

    const passwordValid = await bcrypt.compare(
      changeEmailDto.password,
      user.passwordHash,
    );
    if (!passwordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const existingUser = await this.authRepo.findOne({
      where: { email: changeEmailDto.newEmail },
      withDeleted: false,
    });
    if (existingUser) {
      throw new ConflictException('Email address is already in use');
    }

    if (user.email === changeEmailDto.newEmail) {
      throw new BadRequestException(
        'New email must be different from current email',
      );
    }

    const otpCode = this.generateOtp();
    const hashedOtp = await bcrypt.hash(otpCode, 12);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 15); // 15 minutes expiry

    await this.otpRepo.save({
      authId: user.id,
      purpose: OtpPurpose.EMAIL_CHANGE,
      codeHash: hashedOtp,
      expiresAt,
      attemptsLeft: 5,
    });

    // const userProfile = await this.userProfileRepo.findOne({
    //   where: { authId: user.id },
    // });

    // const firstName = userProfile?.firstName || 'User';

    await this.mail.sendEmailVerification(changeEmailDto.newEmail, otpCode);

    return {
      message:
        'OTP sent to new email address. Please verify to complete email change.',
    };
  }

  async verifyEmailChange(
    userId: string,
    verifyDto: VerifyEmailChangeDto,
  ): Promise<VerifyEmailChangeResponseDto> {
    const user = await this.authRepo.findOne({
      where: { id: userId },
      withDeleted: false,
    });
    if (!user) throw new NotFoundException('User not found');

    const existingUser = await this.authRepo.findOne({
      where: { email: verifyDto.newEmail },
      withDeleted: false,
    });
    if (existingUser) {
      throw new ConflictException('Email address is no longer available');
    }

    const otpCode = await this.otpRepo
      .createQueryBuilder('o')
      .where('o.authId = :authId', { authId: user.id })
      .andWhere('o.purpose = :purpose', {
        purpose: OtpPurpose.EMAIL_CHANGE,
      })
      .andWhere('o.usedAt IS NULL')
      .orderBy('o.createdAt', 'DESC')
      .addSelect('o.codeHash')
      .getOne();

    if (!otpCode) throw new NotFoundException('OTP not found or already used');

    if (new Date() > otpCode.expiresAt) {
      await this.otpRepo.update({ id: otpCode.id }, { usedAt: () => 'NOW()' });
      throw new BadRequestException('OTP expired');
    }

    const otpValid = await bcrypt.compare(verifyDto.otp, otpCode.codeHash);
    if (!otpValid) {
      if (otpCode.attemptsLeft > 0) {
        await this.otpRepo.decrement({ id: otpCode.id }, 'attemptsLeft', 1);
      }
      const left = Math.max(otpCode.attemptsLeft - 1, 0);
      throw new BadRequestException(`Invalid OTP. Attempts left: ${left}`);
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        OtpCode,
        { id: otpCode.id },
        { usedAt: () => 'NOW()' },
      );
      await manager.update(
        Auth,
        { id: user.id },
        { email: verifyDto.newEmail },
      );
    });

    return {
      message: 'Email changed successfully',
    };
  }

  async handleGoogleAuth(
    googleUser: GoogleUserDto,
    meta: AuthMeta,
  ): Promise<LoginResponseDto> {
    return this.oauthService.handleGoogleAuth(googleUser, meta);
  }
}
