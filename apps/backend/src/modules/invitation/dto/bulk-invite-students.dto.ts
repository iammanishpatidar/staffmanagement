import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, MaxLength, IsEnum } from 'class-validator';
import { UserRole } from '@acme/database';

export class BulkInviteStudentsDto {
  @ApiProperty({
    description: 'Optional personal message to include with invitations',
    example:
      "Welcome to our organization! We're excited to have you join our learning platform.",
    maxLength: 1000,
  })
  @IsOptional()
  @MaxLength(1000, { message: 'Message cannot exceed 1000 characters' })
  message?: string;

  @ApiProperty({
    description: 'Role to assign to invited users',
    enum: UserRole,
    example: UserRole.STUDENT,
    default: UserRole.STUDENT,
  })
  @IsEnum(UserRole, { message: 'Role must be either student or member' })
  @IsOptional()
  role?: UserRole;
}
