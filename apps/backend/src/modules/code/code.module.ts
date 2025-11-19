import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CodeController } from './code.controller.js';
import { CodeService } from './code.service.js';
import { AppCacheModule } from '../../common/cache/cache.module.js';

/**
 * Code Execution Module
 *
 * Provides secure code execution functionality for code-based questions.
 * Supports multiple programming languages and test case validation.
 *
 * Features:
 * - JWT authentication and authorization
 * - Secure code execution in sandbox environment
 * - Multiple programming language support
 * - Test case validation
 * - Resource limits (CPU, memory, time)
 * - Comprehensive error handling
 *
 * Dependencies:
 * - JwtModule for JWT authentication (required by JwtAuthGuard)
 * - AppCacheModule for caching (required by JwtAuthGuard)
 *
 * @module CodeModule
 */
@Module({
  imports: [
    AppCacheModule, // Redis caching module (required by JwtAuthGuard)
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
  controllers: [CodeController],
  providers: [CodeService],
  exports: [CodeService],
})
export class CodeModule {}

