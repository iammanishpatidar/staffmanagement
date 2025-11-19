import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { InvitationService } from './invitation.service.js';
import { AcceptInvitationDto } from './dto/accept-invitation.dto.js';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

@ApiTags('Public Invitations')
@Controller('public/invitations')
export class PublicInvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Accept organization invitation',
    description:
      'Accepts an invitation to join an organization. Validates user account exists and updates user role and organization membership.',
  })
  @ApiBody({ type: AcceptInvitationDto })
  @ApiCreatedResponse({ description: 'Invitation accepted successfully.' })
  async acceptInvitation(@Body() acceptInvitationDto: AcceptInvitationDto) {
    return this.invitationService.acceptInvitation(acceptInvitationDto);
  }
}
