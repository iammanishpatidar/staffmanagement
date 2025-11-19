import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsBoolean,
  IsEnum,
  MinLength,
  MaxLength,
  Matches,
  Length,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { UserRole, OtpPurpose } from '@acme/database';
import { IsUUID } from 'class-validator';

export class SignUpDto {
  @ApiProperty({ example: 'alice@example.com' })
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email!: string;

  @ApiProperty({
    minLength: 8,
    description:
      'At least 8 chars, with letters and numbers (and preferably a symbol).',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'password must contain at least one letter and one number',
  })
  password!: string;

  @ApiProperty({ example: 'John' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  firstName!: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  lastName!: string;

  @ApiProperty({
    required: false,
    description: 'Optional organization ID to associate user with',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @IsOptional()
  @IsBoolean()
  @IsEnum(UserRole, { message: 'role must be one of: student | admin' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.toLowerCase().trim() : value,
  )
  role?: UserRole;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  deviceLabel?: string;
}

export class SignUpResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'alice@example.com' })
  email!: string;

  @ApiProperty({ example: 'John' })
  firstName!: string;

  @ApiProperty({ example: 'Doe' })
  lastName!: string;

  @ApiProperty({ example: false })
  isVerified!: boolean;

  @ApiProperty({ format: 'uuid', description: 'Registered device id' })
  deviceId!: string;

  @ApiProperty({ example: 'student' })
  role?: UserRole;

  @ApiProperty({
    example:
      'Account created. Please verify your email with the OTP sent to you.',
  })
  message!: string;
}

export class VerifyEmailDto {
  @ApiProperty({ example: 'student@mailinator.com' })
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email!: string;

  @ApiProperty({ example: '539214', description: '6-digit OTP code' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(6, 6, { message: 'OTP must be exactly 6 digits' })
  @Matches(/^\d{6}$/, { message: 'OTP must contain only digits' })
  otp!: string;
}

export class AuthenticatedSessionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'alice@example.com' })
  email!: string;

  @ApiProperty({ example: true })
  isVerified!: boolean;

  @ApiProperty({ example: 'student' })
  role!: UserRole;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'JWT access token',
  })
  accessToken!: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'JWT refresh token',
  })
  refreshToken!: string;

  @ApiProperty({ format: 'uuid', description: 'Session ID' })
  sessionId!: string;

  @ApiProperty({ format: 'uuid', description: 'Device ID' })
  deviceId!: string;

  @ApiProperty({
    example: '2024-01-15T10:30:00.000Z',
    description: 'Token expiration time',
  })
  expiresAt!: string;
}

export class VerifyEmailResponseDto extends AuthenticatedSessionResponseDto {
  @ApiProperty({ example: 'Email verified successfully' })
  message!: string;
}

export class RequestOtpDto {
  @ApiProperty({ example: 'user@mail.com' })
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email!: string;

  @ApiProperty({ enum: OtpPurpose, example: OtpPurpose.PASSWORD_RESET })
  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}

export class RequestOtpResponseDto {
  @ApiProperty({ example: 'If an account exists, a code has been sent' })
  message!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'alice@example.com' })
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email!: string;

  @ApiProperty({
    minLength: 8,
    description: 'User password',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  deviceLabel?: string;

  // @IsOptional()
  // @IsBoolean()
  // @ApiProperty({
  //   example: false,
  //   description: "Remember this device for future logins"
  // })
  // rememberDevice?: boolean;
}

export class LoginResponseDto extends AuthenticatedSessionResponseDto {
  @ApiProperty({ example: 'Login successful' })
  message!: string;
}

export class LogoutDto {
  @ApiProperty({ description: 'Session ID to revoke' })
  @IsUUID()
  sessionId!: string;

  @ApiProperty({
    description:
      'Plain refresh token string (opaque). Used to invalidate the token family. If omitted or incorrect, the session is still revoked.',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MinLength(16)
  refreshToken?: string;
}

export class LogoutResponseDto {
  @ApiProperty()
  message!: string;
}

export class LogoutAllResponseDto {
  @ApiProperty()
  message!: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Current refresh token to rotate',
    example: 'a026fef8-c8b7-4aa5-a2c3-e2fc4c3339b4',
  })
  @IsString()
  @MinLength(16)
  refreshToken!: string;

  @ApiProperty({
    description: 'Session ID associated with the refresh token',
    format: 'uuid',
  })
  @IsUUID()
  sessionId!: string;
}

export class RefreshTokenResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'alice@example.com' })
  email!: string;

  @ApiProperty({ example: 'student' })
  role!: UserRole;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'New JWT access token',
  })
  accessToken!: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'New JWT refresh token',
  })
  refreshToken!: string;

  @ApiProperty({ format: 'uuid', description: 'Session ID' })
  sessionId!: string;

  @ApiProperty({
    example: '2024-01-15T10:30:00.000Z',
    description: 'Token expiration time',
  })
  expiresAt!: string;

  @ApiProperty({ example: 'Tokens refreshed successfully' })
  message!: string;
}

export class ChangeEmailDto {
  @ApiProperty({
    example: 'current@example.com',
    description: 'Current email address',
  })
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  currentEmail!: string;

  @ApiProperty({
    example: 'newemail@example.com',
    description: 'New email address',
  })
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  newEmail!: string;

  @ApiProperty({
    example: 'currentpassword123',
    description: 'Current account password for verification',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password!: string;
}

export class ChangeEmailResponseDto {
  @ApiProperty({
    example:
      'OTP sent to new email address. Please verify to complete email change.',
  })
  message!: string;
}

export class VerifyEmailChangeDto {
  @ApiProperty({
    example: 'newemail@example.com',
    description: 'New email address to verify',
  })
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  newEmail!: string;

  @ApiProperty({
    example: '539214',
    description: '6-digit OTP code sent to new email',
  })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(6, 6, { message: 'OTP must be exactly 6 digits' })
  @Matches(/^\d{6}$/, { message: 'OTP must contain only digits' })
  otp!: string;
}

export class VerifyEmailChangeResponseDto {
  @ApiProperty({ example: 'Email changed successfully' })
  message!: string;
}
