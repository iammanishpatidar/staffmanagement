import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { SessionsListResponseDto } from './session.dto.js';
import type { SessionResponseDto } from './session.dto.js';
import { Session, DeviceInfo } from '@acme/database';

@Injectable()
export class SessionService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    @InjectRepository(DeviceInfo)
    private readonly deviceRepo: Repository<DeviceInfo>,
  ) {}

  async getUserSessions(userId: string): Promise<SessionsListResponseDto> {
    const sessions = await this.sessionRepo.find({
      where: {
        authId: userId,
        revokedAt: IsNull(), // Active sessions only
      },
      relations: ['device'],
      order: {
        lastSeenAt: 'DESC',
      },
    });

    if (!sessions.length) {
      throw new NotFoundException('No active sessions found');
    }

    const sessionDtos: SessionResponseDto[] = sessions.map((session) => ({
      id: session.id,
      ipAddress: session.ipAddress,
      userAgent: session.userAgent,
      createdAt: session.createdAt,
      lastSeenAt: session.lastSeenAt,
      isActive: session.isActive,
      device: session.device
        ? {
            id: session.device.id,
            userAgent: session.device.userAgent,
            ipAddress: session.device.ipAddress,
            deviceType: session.device.deviceType,
            os: session.device.os,
            appVersion: session.device.appVersion,
            deviceLabel: session.device.deviceLabel,
            isTrusted: session.device.isTrusted,
            registeredAt: session.device.registeredAt,
            lastActive: session.device.lastActive,
          }
        : null,
    }));

    return {
      sessions: sessionDtos,
      total: sessionDtos.length,
      message: 'Sessions retrieved successfully',
    };
  }

  async revokeSession(
    userId: string,
    sessionId: string,
  ): Promise<{ message: string }> {
    const session = await this.sessionRepo.findOne({
      where: {
        id: sessionId,
        authId: userId,
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.revokedAt) {
      return { message: 'Session already revoked' };
    }

    session.revoke();
    await this.sessionRepo.save(session);

    return { message: 'Session revoked successfully' };
  }

  async revokeAllSessions(
    userId: string,
  ): Promise<{ message: string; revokedCount: number }> {
    const sessions = await this.sessionRepo.find({
      where: {
        authId: userId,
        revokedAt: IsNull(),
      },
    });

    if (!sessions.length) {
      return {
        message: 'No active sessions to revoke',
        revokedCount: 0,
      };
    }

    const now = new Date();
    sessions.forEach((session) => session.revoke(now));
    await this.sessionRepo.save(sessions);

    return {
      message: 'All sessions revoked successfully',
      revokedCount: sessions.length,
    };
  }
}
