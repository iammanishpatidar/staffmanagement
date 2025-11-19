import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class CancelInvitationDto {
  @ApiProperty({
    description: 'ID of the invitation to cancel',
    example: 'invitation-uuid-here',
  })
  @IsString()
  @IsNotEmpty()
  invitationId!: string;
}
