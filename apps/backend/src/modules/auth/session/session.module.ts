import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { SessionController } from './session.controller.js';
import { SessionService } from './session.service.js';
import { Session, DeviceInfo, Auth } from '@acme/database';

@Module({
  imports: [
    TypeOrmModule.forFeature([Session, DeviceInfo, Auth]),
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
  controllers: [SessionController],
  providers: [SessionService],
  exports: [SessionService, JwtModule],
})
export class SessionModule {}
