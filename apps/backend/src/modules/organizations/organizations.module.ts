import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Organization } from '@acme/database';
import { OrganizationController } from './organization.controller.js';
import { OrganizationService } from './organization.service.js';

/**
 * Organizations Module
 *
 * Production-ready module for organization management.
 * Provides secure, authenticated endpoints for retrieving organization data.
 *
 * Features:
 * - JWT authentication and authorization
 * - Comprehensive error handling
 * - Logging and monitoring
 * - API documentation
 *
 * @module OrganizationsModule
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Organization]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET') || 'your-secret-key',
        signOptions: {
          expiresIn: configService.get<string>('JWT_EXPIRES_IN') || '15m',
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [OrganizationController],
  providers: [OrganizationService],
  exports: [OrganizationService, TypeOrmModule],
})
export class OrganizationsModule {}
