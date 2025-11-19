import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { UsersModule } from './modules/users/users.module.js';
import { AppCacheModule } from '../../backend/src/common/cache/cache.module.js';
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

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../backend/.env'],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        url: configService.get<string>('SUPERADMIN_DATABASE_URL') || configService.get<string>('DATABASE_URL'),
        synchronize: false,
        logging: true,
        entities: [Auth, DeviceInfo, OtpCode, Session, RefreshToken, UsersProfile, Organization, PasswordReset],
        ssl:
          configService.get<string>('DATABASE_URL')?.includes('neon.tech') ||
          configService.get<string>('NODE_ENV') === 'production'
            ? { rejectUnauthorized: false }
            : false,
      }),
      inject: [ConfigService],
    }),
    AppCacheModule,
    UsersModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
