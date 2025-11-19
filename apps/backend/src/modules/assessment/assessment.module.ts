import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  Assessment,
  Organization,
  Auth,
  AssessmentAttempt,
  AssessmentQuestion,
  UsersProfile,
} from '@acme/database';
import { AssessmentController } from './assessment.controller.js';
import { AssessmentService } from './assessment.service.js';
import { AppCacheModule } from '../../common/cache/cache.module.js';

/**
 * Assessment Module
 *
 * Production-ready module for assessment management.
 * Provides secure, authenticated endpoints for creating and managing assessments.
 *
 * Features:
 * - JWT authentication and authorization
 * - Comprehensive error handling
 * - Transaction support for data integrity
 * - Caching for performance optimization
 * - Logging and monitoring
 * - API documentation
 *
 * Dependencies:
 * - TypeORM for database operations
 * - CacheModule for caching
 * - JwtModule for JWT authentication (required by JwtAuthGuard)
 *
 * @module AssessmentModule
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Assessment,
      Organization,
      Auth,
      AssessmentAttempt,
      AssessmentQuestion,
      UsersProfile,
    ]),
    AppCacheModule, // Redis caching module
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
  controllers: [AssessmentController],
  providers: [AssessmentService],
  exports: [AssessmentService, TypeOrmModule],
})
export class AssessmentModule {}
