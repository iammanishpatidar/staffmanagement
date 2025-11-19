import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  Check,
  ManyToOne,
  JoinColumn,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import { Auth } from './auth.entity.js';

@Entity('device_info')
@Index('idx_device_info_auth_id', ['authId'])
@Index('idx_device_info_trusted', ['authId', 'isTrusted'], {
  where: 'is_trusted = true',
})
@Index('idx_device_info_last_active', ['lastActive'], {
  where: 'last_active IS NOT NULL',
})
@Index('idx_device_info_device_type', ['deviceType'], {
  where: 'device_type IS NOT NULL',
})
@Index('idx_device_info_os', ['os'], { where: 'os IS NOT NULL' })
@Check(
  'chk_last_active_after_register',
  'last_active IS NULL OR last_active >= registered_at',
)
@Check('chk_user_agent_not_empty', 'char_length(trim(user_agent)) > 0')
@Check(
  'chk_valid_ip_format',
  'ip_address IS NULL OR family(ip_address) IN (4, 6)',
)
export class DeviceInfo {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'auth_id', type: 'uuid', nullable: false })
  authId!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'auth_id', referencedColumnName: 'id' })
  auth!: Auth;

  @Column({ name: 'user_agent', type: 'text', nullable: false })
  userAgent!: string;

  @Column({ name: 'ip_address', type: 'inet', nullable: true })
  ipAddress?: string | null;

  @Column({ name: 'device_type', type: 'varchar', length: 50, nullable: true })
  deviceType?: string | null;

  @Column({ name: 'os', type: 'varchar', length: 100, nullable: true })
  os?: string | null;

  @Column({ name: 'app_version', type: 'varchar', length: 50, nullable: true })
  appVersion?: string | null;

  @Column({ name: 'device_label', type: 'text', nullable: true })
  deviceLabel?: string | null;

  @Column({
    name: 'is_trusted',
    type: 'boolean',
    default: false,
    nullable: false,
  })
  isTrusted!: boolean;

  @CreateDateColumn({
    name: 'registered_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  registeredAt!: Date;

  @Column({ name: 'last_active', type: 'timestamptz', nullable: true })
  lastActive?: Date | null;

  @BeforeInsert()
  @BeforeUpdate()
  normalizeStrings(): void {
    if (typeof this.userAgent === 'string')
      this.userAgent = this.userAgent.trim();

    // Normalize optional short text fields (empty string -> null, trim whitespace)
    const scrub = (v?: string | null) =>
      typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v;

    this.deviceType = scrub(this.deviceType) ?? null;
    this.os = scrub(this.os) ?? null;
    this.appVersion = scrub(this.appVersion) ?? null;
    this.deviceLabel = scrub(this.deviceLabel) ?? null;

    if (typeof this.ipAddress === 'string')
      this.ipAddress = this.ipAddress.trim();
  }
}
