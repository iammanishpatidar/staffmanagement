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
import { Exclude } from 'class-transformer';
import * as bcrypt from 'bcrypt';
import { Auth } from './auth.entity.js';

export enum OtpPurpose {
  EMAIL_VERIFICATION = 'email_verification',
  PASSWORD_RESET = 'password_reset',
  LOGIN_VERIFICATION = 'login_verification',
  EMAIL_CHANGE = 'email_change',
}

@Entity('otp_code')
@Index('uniq_active_otp_per_purpose', ['authId', 'purpose'], {
  unique: true,
  where: 'used_at IS NULL',
})
@Index('idx_otp_auth_id_active', ['authId'], {
  where: 'used_at IS NULL',
})
@Index('idx_otp_expires_at', ['expiresAt'], {
  where: 'used_at IS NULL',
})
@Index('idx_otp_used_at', ['usedAt'], {
  where: 'used_at IS NOT NULL',
})
@Check('chk_otp_attempts_left', 'attempts_left >= 0')
@Check('chk_otp_code_hash_length', 'char_length(code_hash) >= 60')
@Check('chk_otp_expires_future', 'expires_at > created_at')
export class OtpCode {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'auth_id', type: 'uuid', nullable: false })
  authId!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'auth_id', referencedColumnName: 'id' })
  auth!: Auth;

  @Column({
    name: 'purpose',
    type: 'enum',
    enum: OtpPurpose,
    enumName: 'otp_purpose_t',
    nullable: false,
  })
  purpose!: OtpPurpose;

  @Column({
    name: 'code_hash',
    type: 'text',
    nullable: false,
    select: false,
  })
  @Exclude({ toPlainOnly: true })
  codeHash!: string;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: false })
  expiresAt!: Date;

  @Column({
    name: 'attempts_left',
    type: 'smallint',
    default: 5,
    nullable: false,
  })
  attemptsLeft!: number;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  createdAt!: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt?: Date | null;

  @BeforeInsert()
  @BeforeUpdate()
  async ensureHashAndNormalize(): Promise<void> {
    if (this.codeHash && !this.isBcryptHash(this.codeHash)) {
      this.codeHash = await this.hashValue(this.codeHash);
    }
  }

  private async hashValue(plain: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(plain, saltRounds);
  }

  private isBcryptHash(value: string): boolean {
    return /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(value);
  }
}
