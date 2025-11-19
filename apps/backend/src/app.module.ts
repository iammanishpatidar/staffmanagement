import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { MailModule } from './modules/mail/mail.module.js';
import { FilesModule } from './modules/files/files.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { OrganizationsModule } from './modules/organizations/organizations.module.js';
import { InvitationModule } from './modules/invitation/invitation.module.js';
import { CommunityModule } from './modules/community/community.module.js';
import { AssessmentModule } from './modules/assessment/assessment.module.js';
import { QuestionModule } from './modules/question/question.module.js';
import { AttemptModule } from './modules/attempts/attempt.module.js';
import { CodeModule } from './modules/code/code.module.js';
import { AppCacheModule } from './common/cache/cache.module.js';
import { createThrottlerConfig } from './common/throttler/throttler.config.js';
import { CustomThrottlerGuard } from './common/throttler/throttler.guard.js';
import {
  Auth,
  DeviceInfo,
  OtpCode,
  Session,
  RefreshToken,
  UsersProfile,
  Organization,
  PasswordReset,
  OrganizationInvitation,
  CommunityGroup,
  CommunityGroupMember,
  Assessment,
  AssessmentQuestion,
  AssessmentAttempt,
  AssessmentAnalytics,
} from '@acme/database';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const dbUrl = configService.get<string>('DATABASE_URL') || '';

        // Determine SSL configuration
        let sslConfig: boolean | { rejectUnauthorized: boolean } = false;

        // Always use SSL for Neon
        if (dbUrl.includes('neon.tech')) {
          sslConfig = { rejectUnauthorized: false };
        }
        // Never use SSL for local/Docker connections
        else if (
          dbUrl.includes('localhost') ||
          dbUrl.includes('127.0.0.1') ||
          dbUrl.includes('@db:')
        ) {
          sslConfig = false;
        }
        // For other production databases, use SSL based on explicit env var
        else if (configService.get<string>('DB_SSL') === 'true') {
          sslConfig = { rejectUnauthorized: false };
        }

        return {
          type: 'postgres' as const,
          url: dbUrl,
          synchronize: false,
          logging: true,
          entities: [
            Auth,
            DeviceInfo,
            OtpCode,
            Session,
            RefreshToken,
            UsersProfile,
            Organization,
            PasswordReset,
            OrganizationInvitation,
            CommunityGroup,
            CommunityGroupMember,
            Assessment,
            AssessmentQuestion,
            AssessmentAttempt,
            AssessmentAnalytics,
          ],
          ssl: sslConfig,
        };
      },
      inject: [ConfigService],
    }),
    // Rate Limiting with Redis storage
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: createThrottlerConfig,
      inject: [ConfigService],
    }),
    AppCacheModule, // Redis caching module
    AuthModule,
    MailModule,
    FilesModule,
    UsersModule,
    OrganizationsModule,
    InvitationModule,
    CommunityModule,
    AssessmentModule,
    QuestionModule,
    AttemptModule,
    CodeModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Apply global rate limiting to all routes
    {
      provide: APP_GUARD,
      useClass: CustomThrottlerGuard,
    },
  ],
})
export class AppModule {}
