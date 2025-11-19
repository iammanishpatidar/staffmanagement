import {
  Injectable,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes } from 'crypto';
import {
  OrganizationInvitation,
  InvitationStatus,
  UserRole,
  Organization,
  Auth,
  UsersProfile,
} from '@acme/database';
import { InviteUserDto } from './dto/invite-user.dto.js';
import { ResendInvitationDto } from './dto/resend-invitation.dto.js';
import { AcceptInvitationDto } from './dto/accept-invitation.dto.js';
import { BulkInviteStudentsDto } from './dto/bulk-invite-students.dto.js';
import { DeclineInvitationDto } from './dto/decline-invitation.dto.js';
import { CancelInvitationDto } from './dto/cancel-invitation.dto.js';
import { encryptJson } from '../../common/helpers/crypto.helper.js';
import { buildFrontendUrl } from '../../common/helpers/url.helper.js';
import { MailService } from '../mail/mail.service.js';
import { CSVParserHelper } from '../../common/helpers/csv-parser.helper.js';
import { CSVTemplateHelper } from '../../common/helpers/csv-template.helper.js';
import {
  DownloadTemplateDto,
  TemplateType,
} from './dto/download-template.dto.js';
import { CacheService } from '../../common/cache/cache.service.js';

@Injectable()
export class InvitationService {
  constructor(
    @InjectRepository(OrganizationInvitation)
    private readonly invitationRepository: Repository<OrganizationInvitation>,
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,
    @InjectRepository(Auth)
    private readonly authRepository: Repository<Auth>,
    @InjectRepository(UsersProfile)
    private readonly usersProfileRepository: Repository<UsersProfile>,
    private readonly mailService: MailService,
    private readonly cacheService: CacheService,
  ) {}

  async inviteUser(
    organizationId: string,
    invitedByAuthId: string,
    inviteUserDto: InviteUserDto,
  ): Promise<{
    message: string;
    totalRequested: number;
    invited: { email: string; invitationId: string }[];
    skipped: { email: string; reason: string }[];
    failed: { email: string; reason: string }[];
  }> {
    const { emails, role, message } = inviteUserDto;

    const normalizedEmails = emails
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.length > 0);

    const uniqueEmails = Array.from(new Set(normalizedEmails));

    if (uniqueEmails.length === 0) {
      throw new BadRequestException(
        'At least one valid email address must be provided.',
      );
    }

    const organization = await this.organizationRepository.findOne({
      where: { id: organizationId },
      select: ['name'],
    });

    const organizationName = organization?.name || 'Our Organization';

    const result = {
      message: '',
      totalRequested: uniqueEmails.length,
      invited: [] as { email: string; invitationId: string }[],
      skipped: [] as { email: string; reason: string }[],
      failed: [] as { email: string; reason: string }[],
    };

    for (const email of uniqueEmails) {
      try {
        const existingInvitation = await this.invitationRepository.findOne({
          where: {
            organizationId,
            email,
            status: InvitationStatus.PENDING,
          },
        });

        if (existingInvitation) {
          result.skipped.push({
            email,
            reason:
              'A pending invitation already exists for this email address',
          });
          continue;
        }

        const invitationToken = this.generateInvitationToken();

        const invitation = this.invitationRepository.create({
          organizationId,
          email,
          invitedByAuthId,
          invitationToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          message,
          status: InvitationStatus.PENDING,
        });

        const savedInvitation =
          await this.invitationRepository.save(invitation);

        const invitationLink = this.generateInvitationLink(
          organizationId,
          role,
          savedInvitation.id,
        );

        await this.mailService.sendInvitationEmail(
          email,
          organizationName,
          role,
          invitationLink,
          message,
        );

        result.invited.push({
          email,
          invitationId: savedInvitation.id,
        });
      } catch (error) {
        const errorMessage =
          error instanceof ConflictException ||
          error instanceof BadRequestException
            ? error.message
            : error instanceof Error
              ? error.message
              : 'Unknown error occurred while sending invitation';
        result.failed.push({
          email,
          reason: errorMessage,
        });
      }
    }

    const { invited, skipped, failed } = result;

    result.message = [
      `${invited.length} invitation(s) sent`,
      skipped.length > 0
        ? `${skipped.length} email(s) skipped due to existing pending invitations`
        : null,
      failed.length > 0 ? `${failed.length} invitation(s) failed` : null,
    ]
      .filter((part): part is string => Boolean(part))
      .join(', ');

    return result;
  }

  async resendInvitation(
    organizationId: string,
    resendInvitationDto: ResendInvitationDto,
  ): Promise<{ message: string; invitationId: string }> {
    const { email } = resendInvitationDto;

    const existingInvitation = await this.invitationRepository.findOne({
      where: {
        organizationId,
        email: email.toLowerCase(),
        status: InvitationStatus.PENDING,
      },
    });

    if (!existingInvitation) {
      throw new BadRequestException(
        'No pending invitation found for this email address',
      );
    }

    if (
      existingInvitation.expiresAt &&
      existingInvitation.expiresAt < new Date()
    ) {
      throw new BadRequestException('Invitation has expired');
    }

    const newInvitationToken = this.generateInvitationToken();
    const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    existingInvitation.invitationToken = newInvitationToken;
    existingInvitation.expiresAt = newExpiresAt;
    existingInvitation.updatedAt = new Date();

    const updatedInvitation =
      await this.invitationRepository.save(existingInvitation);

    const organization = await this.organizationRepository.findOne({
      where: { id: organizationId },
      select: ['name'],
    });

    const organizationName = organization?.name || 'Our Organization';

    const invitationLink = this.generateInvitationLink(
      organizationId,
      UserRole.STUDENT,
      updatedInvitation.id,
    );

    await this.mailService.sendInvitationEmail(
      email.toLowerCase(),
      organizationName,
      UserRole.STUDENT,
      invitationLink,
      existingInvitation.message,
    );

    return {
      message: 'Invitation resent successfully',
      invitationId: updatedInvitation.id,
    };
  }

  async acceptInvitation(
    acceptInvitationDto: AcceptInvitationDto,
  ): Promise<{ message: string; organizationId: string; role: string }> {
    const { email, token } = acceptInvitationDto;

    let invitationData: {
      organizationId: string;
      role: UserRole;
      invitationId: string;
      timestamp: number;
    };

    try {
      const { decryptJson } = await import(
        '../../common/helpers/crypto.helper.js'
      );
      invitationData = decryptJson(token);
    } catch {
      throw new BadRequestException('Invalid or corrupted invitation token');
    }

    const invitation = await this.invitationRepository.findOne({
      where: {
        id: invitationData.invitationId,
        email: email.toLowerCase(),
        status: InvitationStatus.PENDING,
      },
    });

    if (!invitation) {
      throw new BadRequestException(
        'Invitation not found or has already been processed',
      );
    }

    if (invitation.expiresAt && invitation.expiresAt < new Date()) {
      throw new BadRequestException('Invitation has expired');
    }

    const user = await this.authRepository.findOne({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      throw new BadRequestException(
        'Your account does not exist. Please sign up first, then you can join this organization.',
      );
    }

    const existingProfile = await this.usersProfileRepository.findOne({
      where: { authId: user.id },
    });

    if (existingProfile?.organizationId) {
      throw new BadRequestException(
        'You are already a member of an organization. Please leave your current organization before joining a new one.',
      );
    }

    user.role = invitationData.role;
    await this.authRepository.save(user);

    if (existingProfile) {
      existingProfile.organizationId = invitationData.organizationId;
      await this.usersProfileRepository.save(existingProfile);
    } else {
      const newProfile = this.usersProfileRepository.create({
        authId: user.id,
        organizationId: invitationData.organizationId,
        firstName: user.email.split('@')[0],
        lastName: 'User',
      });
      await this.usersProfileRepository.save(newProfile);
    }

    invitation.status = InvitationStatus.ACCEPTED;
    invitation.acceptedAt = new Date();
    await this.invitationRepository.save(invitation);

    // Invalidate user cache since role and organization changed
    await this.cacheService.invalidateUserCache(user.id);

    // Invalidate organization cache
    await this.cacheService.invalidateOrganizationCache(
      invitationData.organizationId,
    );

    return {
      message: 'Invitation accepted successfully. Welcome to the organization!',
      organizationId: invitationData.organizationId,
      role: invitationData.role,
    };
  }

  private generateInvitationToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private generateInvitationLink(
    organizationId: string,
    role: UserRole,
    invitationId: string,
  ): string {
    const encryptedPayload = encryptJson({
      organizationId,
      role,
      invitationId,
      timestamp: Date.now(),
    });
    return buildFrontendUrl(`/invitation/${encryptedPayload}`);
  }

  async getInvitationByToken(
    token: string,
  ): Promise<OrganizationInvitation | null> {
    return this.invitationRepository.findOne({
      where: { invitationToken: token },
      relations: ['organization', 'invitedBy'],
    });
  }

  async declineInvitation(
    declineInvitationDto: DeclineInvitationDto,
  ): Promise<{ message: string }> {
    const { email, token } = declineInvitationDto;

    let invitationData: {
      organizationId: string;
      role: UserRole;
      invitationId: string;
      timestamp: number;
    };

    try {
      const { decryptJson } = await import(
        '../../common/helpers/crypto.helper.js'
      );
      invitationData = decryptJson(token);
    } catch {
      throw new BadRequestException('Invalid or corrupted invitation token');
    }

    const invitation = await this.invitationRepository.findOne({
      where: {
        id: invitationData.invitationId,
        email: email.toLowerCase(),
        status: InvitationStatus.PENDING,
      },
    });

    if (!invitation) {
      throw new BadRequestException(
        'Invitation not found or has already been processed',
      );
    }

    if (invitation.expiresAt && invitation.expiresAt < new Date()) {
      throw new BadRequestException('Invitation has expired');
    }

    invitation.status = InvitationStatus.DECLINED;
    invitation.declinedAt = new Date();

    await this.invitationRepository.save(invitation);

    return {
      message: 'Invitation declined successfully',
    };
  }

  async cancelInvitation(
    organizationId: string,
    cancelledByAuthId: string,
    cancelInvitationDto: CancelInvitationDto,
  ): Promise<{ message: string }> {
    const { invitationId } = cancelInvitationDto;

    const invitation = await this.invitationRepository.findOne({
      where: {
        id: invitationId,
        organizationId,
        invitedByAuthId: cancelledByAuthId,
        status: InvitationStatus.PENDING,
      },
    });

    if (!invitation) {
      throw new BadRequestException(
        'Invitation not found, already processed, or you do not have permission to cancel this invitation',
      );
    }

    invitation.status = InvitationStatus.CANCELLED;
    invitation.cancelledAt = new Date();

    await this.invitationRepository.save(invitation);

    return {
      message: 'Invitation cancelled successfully',
    };
  }

  async bulkInviteStudents(
    organizationId: string,
    invitedByAuthId: string,
    bulkInviteDto: BulkInviteStudentsDto,
    csvFile: Express.Multer.File,
  ): Promise<{
    message: string;
    totalProcessed: number;
    successful: number;
    failed: number;
    errors: string[];
    invitationIds: string[];
  }> {
    const { message, role = UserRole.STUDENT } = bulkInviteDto;

    const fileValidation = CSVParserHelper.validateCSVFile(csvFile);
    if (!fileValidation.isValid) {
      throw new BadRequestException(fileValidation.error);
    }

    if (!csvFile.buffer) {
      throw new BadRequestException(
        'Unable to read CSV file content. Please ensure the file was uploaded correctly.',
      );
    }

    const csvContent = csvFile.buffer.toString('utf-8');
    const parseResult = CSVParserHelper.parseStudentEmails(csvContent);

    if (parseResult.errors.length > 0) {
      throw new BadRequestException(
        `CSV parsing errors: ${parseResult.errors.join(', ')}. Please ensure your CSV file follows the bulk invitation format with email addresses in the first column.`,
      );
    }

    if (parseResult.validEmails === 0) {
      throw new BadRequestException(
        'No valid email addresses found in CSV file',
      );
    }

    const result = {
      message: '',
      totalProcessed: parseResult.totalRows,
      successful: 0,
      failed: 0,
      errors: [] as string[],
      invitationIds: [] as string[],
    };

    for (const { email, rowNumber } of parseResult.emails) {
      try {
        const existingInvitation = await this.invitationRepository.findOne({
          where: {
            organizationId,
            email: email.toLowerCase(),
            status: InvitationStatus.PENDING,
          },
        });

        if (existingInvitation) {
          result.errors.push(
            `Row ${rowNumber}: A pending invitation already exists for ${email}`,
          );
          result.failed++;
          continue;
        }

        const invitationToken = this.generateInvitationToken();

        const invitation = this.invitationRepository.create({
          organizationId,
          email: email.toLowerCase(),
          invitedByAuthId,
          invitationToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          message,
          status: InvitationStatus.PENDING,
        });

        const savedInvitation =
          await this.invitationRepository.save(invitation);

        const invitationLink = this.generateInvitationLink(
          organizationId,
          role,
          savedInvitation.id,
        );

        const organization = await this.organizationRepository.findOne({
          where: { id: organizationId },
          select: ['name'],
        });

        const organizationName = organization?.name || 'Our Organization';

        await this.mailService.sendInvitationEmail(
          email.toLowerCase(),
          organizationName,
          role,
          invitationLink,
          message,
        );

        result.successful++;
        result.invitationIds.push(savedInvitation.id);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
        result.errors.push(`Row ${rowNumber} (${email}): ${errorMessage}`);
        result.failed++;
      }
    }

    result.message = `Bulk invitation completed. ${result.successful} invitations sent successfully, ${result.failed} failed.`;

    return result;
  }

  async downloadTemplate(
    organizationId: string,
    downloadTemplateDto: DownloadTemplateDto,
  ): Promise<{
    content: string;
    filename: string;
    mimeType: string;
    size: number;
    metadata: {
      name: string;
      description: string;
      maxRows: number;
      maxFileSize: string;
      supportedFormats: string[];
      requiredColumns: string[];
    };
  }> {
    const organization = await this.organizationRepository.findOne({
      where: { id: organizationId },
      select: ['name'],
    });

    const organizationName = organization?.name || 'Your Organization';

    const templateResult = CSVTemplateHelper.generateTemplate({
      templateType:
        downloadTemplateDto.templateType || TemplateType.BULK_INVITATION,
      includeSampleData: downloadTemplateDto.includeSampleData ?? true,
      organizationName,
    });

    const metadata = CSVTemplateHelper.getTemplateMetadata(
      downloadTemplateDto.templateType || TemplateType.BULK_INVITATION,
    );

    return {
      ...templateResult,
      metadata,
    };
  }
}
