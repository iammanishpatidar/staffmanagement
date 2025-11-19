import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class DeclineInvitationDto {
  @ApiProperty({
    description: 'Email address of the person declining the invitation',
    example: 'user@example.com',
  })
  @IsString()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'Invitation token from the invitation link',
    example: 'encrypted_invitation_token',
  })
  @IsString()
  @IsNotEmpty()
  token!: string;
}
