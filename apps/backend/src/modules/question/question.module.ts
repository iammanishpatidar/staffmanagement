import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AssessmentQuestion, Assessment } from '@acme/database';
import { QuestionController } from './question.controller.js';
import { QuestionService } from './question.service.js';
import { AppCacheModule } from '../../common/cache/cache.module.js';

/**
 * Question Module
 *
 * Provides endpoints and services for managing assessment questions.
 *
 * Features:
 * - Create assessment questions
 * - Multiple question types (MCQ, Code, Short/Long Answer, AI Interview)
 * - Type-specific validation
 * - Authorization and authentication
 * - Rate limiting
 * - Caching support
 *
 * @module QuestionModule
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([AssessmentQuestion, Assessment]),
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
  controllers: [QuestionController],
  providers: [QuestionService],
  exports: [QuestionService, TypeOrmModule],
})
export class QuestionModule {}
