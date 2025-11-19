import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEmail, IsNotEmpty } from 'class-validator';

export class GoogleUserDto {
  @ApiProperty({ example: 'john.doe@gmail.com' })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({ example: 'John' })
  @IsString()
  @IsNotEmpty()
  firstName!: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
  @IsOptional()
  lastName?: string;

  @ApiProperty({
    example: 'https://lh3.googleusercontent.com/a/photo',
    required: false,
  })
  @IsString()
  @IsOptional()
  picture?: string;

  @ApiProperty({
    description: 'Google OAuth provider ID (profile.id)',
    required: false,
  })
  @IsString()
  @IsOptional()
  accessToken?: string;
}

export class GoogleAuthResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'john.doe@gmail.com' })
  email!: string;

  @ApiProperty({ example: 'John' })
  firstName!: string;

  @ApiProperty({ example: 'Doe' })
  lastName!: string;

  @ApiProperty({ example: true })
  isVerified!: boolean;

  @ApiProperty({ example: 'student' })
  role!: string;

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

  @ApiProperty({ example: 'Successfully authenticated with Google' })
  message!: string;
}

export class GoogleAuthCallbackQueryDto {
  @ApiProperty({
    description: 'Device label for the session',
    required: false,
  })
  @IsOptional()
  @IsString()
  deviceLabel?: string;
}
