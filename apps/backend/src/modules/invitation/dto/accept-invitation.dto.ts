import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AcceptInvitationDto {
  @ApiProperty({
    description: 'Email address of the user accepting the invitation',
    example: 'user@example.com',
    format: 'email',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email!: string;

  @ApiProperty({
    description: 'Encrypted invitation token from the invitation link',
    example: 'encrypted_token_string',
  })
  @IsString({ message: 'Invitation token must be a string' })
  @IsNotEmpty({ message: 'Invitation token is required' })
  token!: string;
}
