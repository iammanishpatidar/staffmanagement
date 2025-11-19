import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  Check,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Auth } from './auth.entity.js';
import { DeviceInfo } from './device_info.entity.js';

@Entity('session')
@Check(
  'chk_last_seen_after_created',
  'last_seen_at IS NULL OR last_seen_at >= created_at',
)
@Check(
  'chk_revoked_after_created',
  'revoked_at IS NULL OR revoked_at >= created_at',
)
@Check(
  'chk_valid_ip_format',
  'ip_address IS NULL OR family(ip_address) IN (4, 6)',
)
@Check('chk_created_not_future', "created_at <= NOW() + INTERVAL '1 minute'")
@Index('idx_session_auth_created', ['authId', 'createdAt'])
@Index('idx_session_active_with_activity', ['authId', 'lastSeenAt'], {
  where: 'revoked_at IS NULL',
})
@Index('idx_session_cleanup', ['lastSeenAt', 'revokedAt'], {
  where: 'last_seen_at IS NOT NULL OR revoked_at IS NOT NULL',
})
@Index('idx_session_device_id', ['deviceId'], {
  where: 'device_id IS NOT NULL',
})
@Index('idx_session_created_at', ['createdAt'])
@Index('idx_session_revoked_at', ['revokedAt'], {
  where: 'revoked_at IS NOT NULL',
})
export class Session {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column('uuid', { name: 'auth_id', nullable: false })
  authId!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'auth_id', referencedColumnName: 'id' })
  auth?: Auth;

  @Column('uuid', { name: 'device_id', nullable: true })
  deviceId?: string | null;

  @ManyToOne(() => DeviceInfo, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'device_id', referencedColumnName: 'id' })
  device?: DeviceInfo | null;

  @Column({ name: 'ip_address', type: 'inet', nullable: true })
  ipAddress?: string | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent?: string | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  createdAt!: Date;

  @Column({ name: 'last_seen_at', type: 'timestamptz', nullable: true })
  lastSeenAt?: Date | null;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt?: Date | null;

  markSeen(now: Date = new Date()) {
    if (!this.revokedAt) this.lastSeenAt = now;
  }

  revoke(now: Date = new Date()) {
    if (!this.revokedAt) this.revokedAt = now;
  }

  get isActive(): boolean {
    return !this.revokedAt;
  }
}
