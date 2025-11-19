import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import {
  Auth,
  DeviceInfo,
  OtpCode,
  Session,
  RefreshToken,
  UsersProfile,
  Organization,
  PasswordReset,
} from '@acme/database';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MailModule } from '../mail/mail.module.js';
import { SessionModule } from './session/session.module.js';
import { DeviceModule } from './device/device.module.js';
import { TokenModule } from './token/token.module.js';
import { GoogleStrategy } from './strategies/google.strategy.js';
import { OAuthService } from './oauth.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Auth,
      DeviceInfo,
      OtpCode,
      Session,
      RefreshToken,
      UsersProfile,
      Organization,
      PasswordReset,
    ]),
    PassportModule,
    MailModule,
    SessionModule,
    DeviceModule,
    TokenModule,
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
  controllers: [AuthController],
  providers: [AuthService, GoogleStrategy, OAuthService],
  exports: [AuthService, JwtModule, OAuthService],
})
export class AuthModule {}
