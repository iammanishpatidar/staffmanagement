import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@acme/database';

export class InviteUserDto {
  @ApiProperty({
    description: 'Email addresses of the users to invite',
    example: ['user1@example.com', 'user2@example.com'],
    type: [String],
    minItems: 1,
  })
  @IsArray({ message: 'emails must be provided as an array' })
  @ArrayNotEmpty({ message: 'At least one email address is required' })
  @ArrayMaxSize(50, {
    message: 'You can invite a maximum of 50 users at a time',
  })
  @ArrayUnique((email: string) => email?.toLowerCase?.(), {
    message: 'Duplicate email addresses are not allowed',
  })
  @IsEmail({}, { each: true, message: 'Each email must be a valid address' })
  emails!: string[];

  @ApiProperty({
    description: 'Role to assign to the invited user',
    enum: UserRole,
    example: UserRole.STUDENT,
  })
  @IsEnum(UserRole, { message: 'Role must be one of: student, admin, member' })
  @IsNotEmpty({ message: 'Role is required' })
  role!: UserRole;

  @ApiPropertyOptional({
    description: 'Optional personal message to include with the invitation',
    example: 'Welcome to our organization!',
    maxLength: 1000,
  })
  @IsOptional()
  @MaxLength(1000, { message: 'Message cannot exceed 1000 characters' })
  message?: string;
}
