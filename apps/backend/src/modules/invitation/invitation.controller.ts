import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  Get,
  Query,
  Res,
  Header,
  UploadedFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { InvitationService } from './invitation.service.js';
import { InviteUserDto } from './dto/invite-user.dto.js';
import { ResendInvitationDto } from './dto/resend-invitation.dto.js';
import { BulkInviteStudentsDto } from './dto/bulk-invite-students.dto.js';
import { DownloadTemplateDto } from './dto/download-template.dto.js';
import { DeclineInvitationDto } from './dto/decline-invitation.dto.js';
import { CancelInvitationDto } from './dto/cancel-invitation.dto.js';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

@ApiTags('Invitations')
@ApiBearerAuth('JWT-auth')
@Controller('invitations')
@UseGuards(JwtAuthGuard)
export class InvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Invite one or more users by email',
    description:
      'Creates pending invitations and emails encrypted links to each recipient.',
  })
  @ApiBody({ type: InviteUserDto })
  @ApiCreatedResponse({
    description: 'Invitations processed successfully.',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        totalRequested: { type: 'number' },
        invited: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              email: { type: 'string', format: 'email' },
              invitationId: { type: 'string' },
            },
          },
        },
        skipped: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              email: { type: 'string', format: 'email' },
              reason: { type: 'string' },
            },
          },
        },
        failed: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              email: { type: 'string', format: 'email' },
              reason: { type: 'string' },
            },
          },
        },
      },
    },
  })
  async inviteUser(@Request() req, @Body() inviteUserDto: InviteUserDto) {
    const organizationId = req.user.organizationId;
    const invitedByAuthId = req.user.sub;

    if (!organizationId) {
      throw new Error('User must be associated with an organization');
    }

    return this.invitationService.inviteUser(
      organizationId,
      invitedByAuthId,
      inviteUserDto,
    );
  }

  @Post('resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Resend invitation email',
    description: 'Resends invitation email to an existing pending invitation.',
  })
  @ApiBody({ type: ResendInvitationDto })
  @ApiCreatedResponse({ description: 'Invitation resent successfully.' })
  async resendInvitation(
    @Request() req,
    @Body() resendInvitationDto: ResendInvitationDto,
  ) {
    const organizationId = req.user.organizationId;

    if (!organizationId) {
      throw new Error('User must be associated with an organization');
    }

    return this.invitationService.resendInvitation(
      organizationId,
      resendInvitationDto,
    );
  }

  @Post('bulk-invite')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('csvFile'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Bulk invite users using CSV file',
    description:
      'Upload a CSV file with user information (bulk invitation format) to send bulk invitations. You can select the role (student or member) for all invited users. Supports both single-column (email only) and multi-column (email, first_name, last_name, role) formats.',
  })
  @ApiBody({
    description: 'CSV file upload with optional message and role selection',
    schema: {
      type: 'object',
      properties: {
        csvFile: {
          type: 'string',
          format: 'binary',
          description:
            'CSV file containing user information (bulk invitation format with email, first_name, last_name, role columns)',
        },
        message: {
          type: 'string',
          description: 'Optional personal message to include with invitations',
          maxLength: 1000,
        },
        role: {
          type: 'string',
          enum: ['student', 'member'],
          description:
            'Role to assign to all invited users (defaults to student)',
          default: 'student',
        },
      },
      required: ['csvFile'],
    },
  })
  @ApiCreatedResponse({
    description: 'Bulk invitations processed successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        totalProcessed: { type: 'number' },
        successful: { type: 'number' },
        failed: { type: 'number' },
        errors: { type: 'array', items: { type: 'string' } },
        invitationIds: { type: 'array', items: { type: 'string' } },
      },
    },
  })
  async bulkInviteStudents(
    @Request() req,
    @Body() bulkInviteDto: BulkInviteStudentsDto,
    @UploadedFile() csvFile: Express.Multer.File,
  ) {
    const organizationId = req.user.organizationId;
    const invitedByAuthId = req.user.sub;

    if (!organizationId) {
      throw new Error('User must be associated with an organization');
    }

    if (!csvFile) {
      throw new Error('CSV file is required');
    }

    return this.invitationService.bulkInviteStudents(
      organizationId,
      invitedByAuthId,
      bulkInviteDto,
      csvFile,
    );
  }

  @Get('template/download')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-cache, no-store, must-revalidate')
  @Header('Pragma', 'no-cache')
  @Header('Expires', '0')
  @ApiOperation({
    summary: 'Download CSV template for bulk student invitations',
    description:
      'Downloads a properly formatted CSV template with sample data and instructions for bulk student invitations.',
  })
  @ApiCreatedResponse({
    description: 'CSV template file download',
    headers: {
      'Content-Type': {
        description: 'CSV file content type',
        schema: { type: 'string', example: 'text/csv; charset=utf-8' },
      },
      'Content-Disposition': {
        description: 'File attachment header',
        schema: {
          type: 'string',
          example:
            'attachment; filename="student-invitation-template-2024-01-15.csv"',
        },
      },
    },
  })
  async downloadTemplate(
    @Request() req,
    @Query() downloadTemplateDto: DownloadTemplateDto,
    @Res() res: Response,
  ) {
    try {
      const organizationId = req.user.organizationId;

      if (!organizationId) {
        throw new Error('User must be associated with an organization');
      }

      const templateResult = await this.invitationService.downloadTemplate(
        organizationId,
        downloadTemplateDto,
      );

      // Sanitize filename for security
      const sanitizedFilename = templateResult.filename
        .replace(/[^a-zA-Z0-9.-]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');

      res.setHeader('Content-Type', templateResult.mimeType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${sanitizedFilename}"`,
      );
      res.setHeader('Content-Length', templateResult.size.toString());
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');

      res.send(templateResult.content);
    } catch (error) {
      if (res.headersSent) {
        return;
      }
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error occurred';
      res.status(500).json({
        message: 'Failed to generate template',
        error: errorMessage,
        statusCode: 500,
      });
    }
  }

  @Post('decline')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Decline an invitation',
    description:
      'Allows the invited user to decline an invitation using their email and invitation token.',
  })
  @ApiBody({ type: DeclineInvitationDto })
  @ApiCreatedResponse({ description: 'Invitation declined successfully.' })
  async declineInvitation(@Body() declineInvitationDto: DeclineInvitationDto) {
    return this.invitationService.declineInvitation(declineInvitationDto);
  }

  @Post('cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel an invitation',
    description:
      'Allows the person who sent the invitation to cancel it. Only the original inviter can cancel an invitation.',
  })
  @ApiBody({ type: CancelInvitationDto })
  @ApiCreatedResponse({ description: 'Invitation cancelled successfully.' })
  async cancelInvitation(
    @Request() req,
    @Body() cancelInvitationDto: CancelInvitationDto,
  ) {
    const organizationId = req.user.organizationId;
    const cancelledByAuthId = req.user.sub;

    if (!organizationId) {
      throw new Error('User must be associated with an organization');
    }

    return this.invitationService.cancelInvitation(
      organizationId,
      cancelledByAuthId,
      cancelInvitationDto,
    );
  }
}
