import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class ForgotPasswordDto {
  @ApiProperty({
    description: 'Email address of the account to reset password for',
    example: 'user@example.com',
    format: 'email',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Password reset token received via email',
    example: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6',
    minLength: 64,
    maxLength: 64,
  })
  @IsString({ message: 'Reset token must be a string' })
  @IsNotEmpty({ message: 'Reset token is required' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^[a-f0-9]{64}$/, {
    message: 'Invalid reset token format',
  })
  token!: string;

  @ApiProperty({
    description: 'New password for the account',
    example: 'NewSecurePassword123!',
    minLength: 8,
    maxLength: 128,
  })
  @IsString({ message: 'Password must be a string' })
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @MaxLength(128, { message: 'Password cannot exceed 128 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  })
  newPassword!: string;

  @ApiProperty({
    description: 'Confirmation of the new password',
    example: 'NewSecurePassword123!',
    minLength: 8,
    maxLength: 128,
  })
  @IsString({ message: 'Password confirmation must be a string' })
  @IsNotEmpty({ message: 'Password confirmation is required' })
  confirmPassword!: string;

  /**
   * Custom validation method to ensure passwords match
   */
  validatePasswordsMatch(): boolean {
    return this.newPassword === this.confirmPassword;
  }
}

export class VerifyResetTokenDto {
  @ApiProperty({
    description: 'Password reset token to verify',
    example: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6',
    minLength: 64,
    maxLength: 64,
  })
  @IsString({ message: 'Reset token must be a string' })
  @IsNotEmpty({ message: 'Reset token is required' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^[a-f0-9]{64}$/, {
    message: 'Invalid reset token format',
  })
  token!: string;
}

// Response DTOs
export class ForgotPasswordResponseDto {
  @ApiProperty({
    description: 'Success message',
    example:
      'If an account with that email exists, you will receive a password reset link shortly.',
  })
  message!: string;

  @ApiProperty({
    description: 'Rate limiting information',
    example: 'You can request another reset in 15 minutes.',
    required: false,
  })
  rateLimitInfo?: string;
}

export class ResetPasswordResponseDto {
  @ApiProperty({
    description: 'Success message',
    example:
      'Your password has been successfully reset. You can now log in with your new password.',
  })
  message!: string;

  @ApiProperty({
    description: 'Whether user should be redirected to login',
    example: true,
  })
  shouldRedirectToLogin!: boolean;
}

export class VerifyResetTokenResponseDto {
  @ApiProperty({
    description: 'Whether the token is valid',
    example: true,
  })
  isValid!: boolean;

  @ApiProperty({
    description: 'Token expiry information',
    example: 'Token expires in 25 minutes',
    required: false,
  })
  expiryInfo?: string;

  @ApiProperty({
    description: 'Associated email (partial for security)',
    example: 'u***@example.com',
    required: false,
  })
  email?: string;
}

// Error response DTOs for better API documentation
export class PasswordResetErrorDto {
  @ApiProperty({
    description: 'Error message',
    example: 'Reset token has expired',
  })
  message!: string;

  @ApiProperty({
    description: 'Error code for programmatic handling',
    example: 'TOKEN_EXPIRED',
    enum: [
      'TOKEN_EXPIRED',
      'TOKEN_INVALID',
      'TOKEN_USED',
      'MAX_ATTEMPTS_REACHED',
      'USER_NOT_FOUND',
      'RATE_LIMIT_EXCEEDED',
      'VALIDATION_ERROR',
    ],
  })
  code!: string;

  @ApiProperty({
    description: 'Additional error details',
    required: false,
  })
  details?: Record<string, any>;
}
