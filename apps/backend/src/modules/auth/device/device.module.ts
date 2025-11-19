import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { DeviceController } from './device.controller.js';
import { DeviceService } from './device.service.js';
import { DeviceInfo, Session, Auth } from '@acme/database';

/**
 * DeviceModule
 *
 * Module for managing user devices.
 * Provides endpoints for listing, filtering, and managing devices
 * linked to user accounts with session management integration.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([DeviceInfo, Session, Auth]),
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
  controllers: [DeviceController],
  providers: [DeviceService],
  exports: [DeviceService],
})
export class DeviceModule {}
