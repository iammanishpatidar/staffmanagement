import {
  Controller,
  Post,
  Headers,
  Ip,
  Req,
  Body,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  UnauthorizedException,
  UseInterceptors,
  UploadedFile,
  Get,
  Query,
  Version,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiConsumes,
  ApiBody,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import {
  SignUpDto,
  SignUpResponseDto,
  VerifyEmailDto,
  VerifyEmailResponseDto,
  RequestOtpDto,
  RequestOtpResponseDto,
  LoginDto,
  LoginResponseDto,
  LogoutDto,
  LogoutResponseDto,
  LogoutAllResponseDto,
  RefreshTokenDto,
  RefreshTokenResponseDto,
  ChangeEmailDto,
  ChangeEmailResponseDto,
  VerifyEmailChangeDto,
  VerifyEmailChangeResponseDto,
} from './dto/auth.dto.js';
import { JwtService } from '@nestjs/jwt';
import { ResponseHandler } from '../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../common/dto/response.handler.js';
import { IpExtractor } from '../../common/ip.extractor.js';
import type { Request } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { OrgSignUpDto } from './dto/org-signup.dto.js';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Express } from 'express';
import {
  ForgotPasswordDto,
  ForgotPasswordResponseDto,
  PasswordResetErrorDto,
  VerifyResetTokenDto,
  VerifyResetTokenResponseDto,
  ResetPasswordDto,
  ResetPasswordResponseDto,
} from './dto/password-reset.dto.js';
import { AuthGuard } from '@nestjs/passport';
import { GoogleAuthCallbackQueryDto } from './dto/google-auth.dto.js';
import { GoogleUserDto } from './dto/google-auth.dto.js';

@Controller('auth')
@ApiTags('Auth')
@ApiBearerAuth('JWT-auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly jwtService: JwtService,
  ) {}

  @Post('signup')
  @Version('1')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ auth: { limit: 5, ttl: 60000 } })
  @ApiOperation({
    summary: 'Sign up a new user and send verification code to email',
  })
  @ApiTooManyRequestsResponse({
    description: 'Too many signup attempts. Please try again later.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'User created successfully',
    type: SignUpResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid request data',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Email already exists',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Internal server error',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async signUp(
    @Body() signUpDto: SignUpDto,
    @Headers('user-agent') userAgent: string,
    @Ip() ip: string,
    @Req() req: Request,
  ): Promise<CustomApiResponse<SignUpResponseDto>> {
    const isDevelopment = process.env.NODE_ENV !== 'production';
    const clientIp = IpExtractor.extract(req, ip, isDevelopment);

    const result = await this.authService.signUp(signUpDto, {
      deviceSignature: uuidv4(),
      userAgent: (userAgent || 'unknown').toString(),
      ip: clientIp,
    });

    return ResponseHandler.success(result, {
      statusCode: HttpStatus.CREATED,
      message: 'Account created successfully',
    });
  }

  @Post('verify-email')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email with OTP' })
  @ApiOkResponse({ type: VerifyEmailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid OTP or OTP expired' })
  @ApiNotFoundResponse({ description: 'User or OTP not found' })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @Headers('user-agent') userAgent: string,
    @Ip() ip: string,
    @Req() req: Request,
  ): Promise<CustomApiResponse<VerifyEmailResponseDto>> {
    const isDevelopment = process.env.NODE_ENV !== 'production';
    const clientIp = IpExtractor.extract(req, ip, isDevelopment);

    const result = await this.authService.verifyEmail(dto.email, dto.otp, {
      userAgent: (userAgent || 'unknown').toString(),
      ip: clientIp ?? null,
    });
    return ResponseHandler.success(result, {
      message: 'Email verified successfully',
    });
  }

  @Post('otp/request')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request or resend OTP for a given purpose' })
  @ApiOkResponse({ type: RequestOtpResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid input' })
  @ApiTooManyRequestsResponse({ description: 'Cooldown active; try later' })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async requestOtp(
    @Body() dto: RequestOtpDto,
  ): Promise<CustomApiResponse<RequestOtpResponseDto>> {
    const result = await this.authService.requestOtp(dto.email, dto.purpose);
    return ResponseHandler.success(result);
  }

  @Post('login')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Throttle({ auth: { limit: 10, ttl: 60000 } }) // 10 login attempts per minute
  @ApiOperation({
    summary: 'Login user with email and password',
  })
  @ApiTooManyRequestsResponse({
    description: 'Too many login attempts. Please try again later.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Login successful',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid credentials or email not verified',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid email or password',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Internal server error',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async login(
    @Body() loginDto: LoginDto,
    @Headers('user-agent') userAgent: string,
    @Ip() ip: string,
    @Req() req: Request,
  ): Promise<CustomApiResponse<LoginResponseDto>> {
    const isDevelopment = process.env.NODE_ENV !== 'production';
    const clientIp = IpExtractor.extract(req, ip, isDevelopment);

    const result = await this.authService.login(loginDto, {
      deviceSignature: uuidv4(),
      userAgent: (userAgent || 'unknown').toString(),
      ip: clientIp,
    });

    return ResponseHandler.success(result, {
      message: 'Login successful',
    });
  }

  @Post('logout')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout from a single session' })
  @ApiOkResponse({ type: LogoutResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid input' })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async logout(
    @Body() dto: LogoutDto,
  ): Promise<CustomApiResponse<LogoutResponseDto>> {
    const result = await this.authService.logout(dto);
    return ResponseHandler.success(result, {
      message: 'Logged out successfully',
    });
  }

  @Post('logout-all')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Logout from all sessions for the authenticated user',
  })
  @ApiOkResponse({ type: LogoutAllResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid Authorization header',
  })
  async logoutAll(
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<LogoutAllResponseDto>> {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization header missing');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    let sub: string | undefined;
    try {
      const decoded = this.jwtService.verify(token);
      sub = decoded?.sub;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
    if (!sub) {
      throw new UnauthorizedException('Invalid token payload');
    }
    const result = await this.authService.logoutAll(sub);
    return ResponseHandler.success(result, {
      message: 'Logged out from all devices successfully',
    });
  }

  @Post('refresh')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refresh access token using a valid refresh token',
    description:
      'Rotates the refresh token and issues new access + refresh tokens',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tokens refreshed successfully',
    type: RefreshTokenResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid or expired refresh token',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid request data',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async refreshToken(
    @Body() dto: RefreshTokenDto,
  ): Promise<CustomApiResponse<RefreshTokenResponseDto>> {
    const result = await this.authService.refreshTokens(dto);
    return ResponseHandler.success(result, {
      message: 'Tokens refreshed successfully',
    });
  }

  @Post('organization/signup')
  @Version('1')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ strict: { limit: 3, ttl: 60000 } }) // 3 organization signups per minute
  @UseInterceptors(FileInterceptor('logo'))
  @ApiOperation({ summary: 'Create an organization and owner account' })
  @ApiConsumes('multipart/form-data')
  @ApiTooManyRequestsResponse({
    description:
      'Too many organization signup attempts. Please try again later.',
  })
  @ApiBody({
    description: 'Organization signup data with optional logo',
    schema: {
      type: 'object',
      properties: {
        email: { type: 'string', format: 'email', example: 'owner@acme.com' },
        password: { type: 'string', minLength: 8, example: 'password123' },
        type: {
          type: 'string',
          enum: ['institute', 'corporate'],
          example: 'corporate',
          description: 'Organization type',
        },
        name: { type: 'string', maxLength: 200, example: 'Acme Corporation' },
        website: { type: 'string', example: 'https://acme.com' },
        sector: {
          type: 'string',
          example: 'technology,education',
          description: 'Comma-separated sectors',
        },
        logo: {
          type: 'string',
          format: 'binary',
          description: 'Organization logo file (optional)',
        },
      },
      required: ['email', 'password', 'type', 'name', 'sector'],
    },
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async organizationSignUp(
    @Body() body: OrgSignUpDto,
    @UploadedFile() logoFile?: Express.Multer.File,
  ): Promise<CustomApiResponse<{ organization: any; owner: any }>> {
    console.log('[Controller] Organization signup request', {
      body: { ...body, password: '[REDACTED]' },
      hasLogo: !!logoFile,
      logoInfo: logoFile
        ? {
            originalname: logoFile.originalname,
            mimetype: logoFile.mimetype,
            size: logoFile.size,
          }
        : null,
    });
    const result = await this.authService.organizationSignUp(body, logoFile);
    return ResponseHandler.success(result, {
      statusCode: HttpStatus.CREATED,
      message:
        "Organization created. Please verify the owner's email with the OTP sent to proceed with login.",
    });
  }

  @Post('forgot-password')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Throttle({ strict: { limit: 3, ttl: 60000 } }) // 3 password reset requests per minute
  @ApiOperation({
    summary: 'Request password reset link',
    description:
      "Send a password reset link to the user's email if the account exists. Always returns success for security reasons.",
  })
  @ApiTooManyRequestsResponse({
    description:
      'Too many password reset requests. Please wait before trying again.',
  })
  @ApiOkResponse({
    description: 'Password reset email sent if account exists',
    type: ForgotPasswordResponseDto,
  })
  @ApiTooManyRequestsResponse({
    description: 'Too many reset requests - rate limited',
    type: PasswordResetErrorDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid email format',
    type: PasswordResetErrorDto,
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
    @Req() req: Request,
  ): Promise<CustomApiResponse<ForgotPasswordResponseDto>> {
    const isDevelopment = process.env.NODE_ENV !== 'production';
    const clientIp = IpExtractor.extract(req, ip, isDevelopment);

    const result = await this.authService.forgotPassword(
      dto,
      clientIp ?? undefined,
      userAgent,
    );

    return ResponseHandler.success(result, {
      message: result.message,
    });
  }

  @Get('reset-token/verify')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify password reset token validity',
    description: 'Check if a password reset token is valid and not expired',
  })
  @ApiQuery({
    name: 'token',
    description: 'Password reset token to verify',
    example: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6',
  })
  @ApiOkResponse({
    description: 'Token verification result',
    type: VerifyResetTokenResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid token format',
    type: PasswordResetErrorDto,
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async verifyResetToken(
    @Query('token') token: string,
  ): Promise<CustomApiResponse<VerifyResetTokenResponseDto>> {
    const dto: VerifyResetTokenDto = { token };
    const result = await this.authService.verifyResetToken(dto);

    return ResponseHandler.success(result, {
      message: result.isValid ? 'Token is valid' : 'Token is invalid',
    });
  }

  @Post('reset-password')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reset password using valid token',
    description:
      'Reset user password using a valid reset token and new password',
  })
  @ApiOkResponse({
    description: 'Password successfully reset',
    type: ResetPasswordResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid token, expired token, or weak password',
    type: PasswordResetErrorDto,
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
    @Req() req: Request,
  ): Promise<CustomApiResponse<ResetPasswordResponseDto>> {
    const isDevelopment = process.env.NODE_ENV !== 'production';
    const clientIp = IpExtractor.extract(req, ip, isDevelopment);

    const result = await this.authService.resetPassword(
      dto,
      clientIp ?? undefined,
    );

    return ResponseHandler.success(result, {
      message: result.message,
    });
  }

  @Post('change-email')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Initiate email change flow (OTP protected)',
    description:
      'Request to change email address. Requires current password and sends OTP to new email.',
  })
  @ApiOkResponse({
    description: 'OTP sent to new email address',
    type: ChangeEmailResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid request data or current password incorrect',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async changeEmail(
    @Body() dto: ChangeEmailDto,
  ): Promise<CustomApiResponse<ChangeEmailResponseDto>> {
    const result = await this.authService.changeEmail(dto);
    return ResponseHandler.success(result, {
      message: result.message,
    });
  }

  @Post('verify-email-change')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify email change with OTP',
    description:
      'Complete email change by verifying the OTP sent to the new email address.',
  })
  @ApiOkResponse({
    description: 'Email successfully changed',
    type: VerifyEmailChangeResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid OTP or OTP expired' })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid Authorization header',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async verifyEmailChange(
    @Body() dto: VerifyEmailChangeDto,
    @Headers('authorization') authHeader?: string,
  ): Promise<CustomApiResponse<VerifyEmailChangeResponseDto>> {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization header missing');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    let userId: string | undefined;
    try {
      const decoded = this.jwtService.verify(token);
      userId = decoded?.sub;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
    if (!userId) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const result = await this.authService.verifyEmailChange(userId, dto);
    return ResponseHandler.success(result, {
      message: result.message,
    });
  }

  @Get('google')
  @Version('1')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({
    summary: 'Initiate Google OAuth flow',
    description: 'Redirects to Google OAuth consent screen',
  })
  @ApiResponse({
    status: HttpStatus.FOUND,
    description: 'Redirect to Google OAuth consent screen',
  })
  async googleAuth() {
    // This endpoint will be handled by Passport Google strategy
    // The user will be redirected to Google's OAuth consent screen
  }

  @Get('google/callback')
  @Version('1')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({
    summary: 'Handle Google OAuth callback',
  })
  @ApiResponse({
    status: HttpStatus.FOUND,
    description: 'Redirect to frontend with tokens in query params',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Google authentication successful',
  })
  @ApiQuery({
    name: 'deviceLabel',
    required: false,
    type: String,
  })
  async googleAuthCallback(
    @Req() req: Request & { user: GoogleUserDto },
    @Headers('user-agent') userAgent: string,
    @Ip() ip: string,
    @Query() query: GoogleAuthCallbackQueryDto,
  ) {
    if (!req.user) {
      throw new UnauthorizedException('No user from Google');
    }

    const isDevelopment = process.env.NODE_ENV !== 'production';
    const clientIp = IpExtractor.extract(req, ip, isDevelopment);

    const result = await this.authService.handleGoogleAuth(req.user, {
      deviceSignature: uuidv4(),
      userAgent: (userAgent || 'unknown').toString(),
      ip: clientIp ?? '',
      deviceLabel: query.deviceLabel,
    });

    // Redirect to frontend with token
    const redirectUrl = new URL(process.env.FRONTEND_URL + '/login');
    redirectUrl.searchParams.set('token', result.accessToken);
    redirectUrl.searchParams.set('refreshToken', result.refreshToken);

    return ResponseHandler.redirect(redirectUrl.toString());
  }
}
