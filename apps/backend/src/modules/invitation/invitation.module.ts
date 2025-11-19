import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import {
  OrganizationInvitation,
  Organization,
  Auth,
  UsersProfile,
} from '@acme/database';
import { InvitationController } from './invitation.controller.js';
import { PublicInvitationController } from './public-invitation.controller.js';
import { InvitationService } from './invitation.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { MailModule } from '../mail/mail.module.js';

@Module({
  imports: [
    MulterModule.register({
      // Use memory storage instead of disk storage
      storage: undefined, // This defaults to memory storage
      fileFilter: (req, file, cb) => {
        if (
          file.mimetype === 'text/csv' ||
          file.originalname.endsWith('.csv')
        ) {
          cb(null, true);
        } else {
          cb(new Error('Only CSV files are allowed!'), false);
        }
      },
      limits: {
        fileSize: 1024 * 1024, // 1MB limit
      },
    }),
    TypeOrmModule.forFeature([
      OrganizationInvitation,
      Organization,
      Auth,
      UsersProfile,
    ]),
    AuthModule,
    MailModule,
  ],
  controllers: [InvitationController, PublicInvitationController],
  providers: [InvitationService],
  exports: [InvitationService],
})
export class InvitationModule {}
