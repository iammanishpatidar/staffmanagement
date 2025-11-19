import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  AssessmentAttempt,
  Assessment,
  AssessmentQuestion,
} from '@acme/database';
import { AttemptController } from './attempt.controller.js';
import { AttemptService } from './attempt.service.js';

/**
 * Attempt Module
 *
 * Production-ready module for assessment attempt management.
 * Provides secure, authenticated endpoints for viewing and managing attempts.
 *
 * Features:
 * - JWT authentication and authorization
 * - Comprehensive error handling
 * - Attempt details with questions and progress
 * - Time remaining calculations
 * - Answer tracking
 * - Logging and monitoring
 * - API documentation
 *
 * Dependencies:
 * - TypeORM for database operations
 * - JwtModule for JWT authentication (required by JwtAuthGuard)
 *
 * @module AttemptModule
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      AssessmentAttempt,
      Assessment,
      AssessmentQuestion,
    ]),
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
  controllers: [AttemptController],
  providers: [AttemptService],
  exports: [AttemptService, TypeOrmModule],
})
export class AttemptModule {}
