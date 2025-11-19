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
import { Session } from './session.entity.js';

/**
 * Refresh tokens are stored as HASHES (tokenHash).
 * Use Argon2id/bcrypt at the service layer; never store raw tokens here.
 */
@Entity('refresh_token')
@Check('chk_expires_after_issued', 'expires_at > issued_at')
@Check(
  'chk_consumed_after_issued',
  'consumed_at IS NULL OR consumed_at >= issued_at',
)
@Check(
  'chk_invalidated_after_issued',
  'invalidated_at IS NULL OR invalidated_at >= issued_at',
)
@Check('chk_not_future_issued', "issued_at <= NOW() + INTERVAL '1 minute'")
@Check('chk_token_hash_not_empty', 'char_length(trim(token_hash)) > 0')
@Check(
  'chk_current_token_logic',
  `(current = true AND consumed_at IS NULL AND invalidated_at IS NULL) OR (current = false)`,
)
@Check(
  'chk_replaced_by_different',
  'replaced_by_id IS NULL OR replaced_by_id <> id',
)
@Index('uniq_current_token_per_session', ['sessionId'], {
  unique: true,
  where: '"current" = true',
})
@Index('idx_refresh_token_family_issued', ['familyId', 'issuedAt'])
@Index('idx_refresh_token_session_current', ['sessionId'], {
  where: '"current" = true',
})
@Index('idx_refresh_token_auth_active', ['authId', 'expiresAt'], {
  where: '"current" = true AND invalidated_at IS NULL',
})
@Index('idx_refresh_token_expires_at', ['expiresAt'])
@Index('idx_refresh_token_expires_at_not_invalidated', ['expiresAt'], {
  where: 'invalidated_at IS NULL',
})
@Index('idx_refresh_token_reuse_detection', ['consumedAt', 'detectedReuse'], {
  where: 'consumed_at IS NOT NULL',
})
@Index('idx_refresh_token_chain_traversal', ['replacedById'], {
  where: 'replaced_by_id IS NOT NULL',
})
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  /** Group id for one rotation chain */
  @Column('uuid', { name: 'family_id', nullable: false })
  familyId!: string;

  @Column('uuid', { name: 'session_id', nullable: false })
  sessionId!: string;

  @ManyToOne(() => Session, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id', referencedColumnName: 'id' })
  session?: Session;

  @Column('uuid', { name: 'auth_id', nullable: false })
  authId!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'auth_id', referencedColumnName: 'id' })
  auth?: Auth;

  @Index({ unique: true })
  @Column({ name: 'token_hash', type: 'text', nullable: false, select: true })
  tokenHash!: string;

  @CreateDateColumn({
    name: 'issued_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  issuedAt!: Date;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: false })
  expiresAt!: Date;

  @Column({ name: 'consumed_at', type: 'timestamptz', nullable: true })
  consumedAt?: Date | null;

  @Column('uuid', { name: 'replaced_by_id', nullable: true })
  replacedById?: string | null;

  @ManyToOne(() => RefreshToken, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'replaced_by_id', referencedColumnName: 'id' })
  replacedBy?: RefreshToken | null;

  @Column({ name: 'invalidated_at', type: 'timestamptz', nullable: true })
  invalidatedAt?: Date | null;

  @Column({
    name: 'detected_reuse',
    type: 'boolean',
    nullable: false,
    default: () => 'false',
  })
  detectedReuse!: boolean;

  @Column({
    name: 'current',
    type: 'boolean',
    nullable: false,
    default: () => 'true',
  })
  current!: boolean;

  // ---------- Convenience helpers (optional) ----------

  get isExpired(): boolean {
    return new Date() >= this.expiresAt;
  }

  markConsumed(at: Date = new Date()) {
    this.consumedAt = at;
    this.current = false;
  }

  invalidate(at: Date = new Date(), reuseDetected = false) {
    this.invalidatedAt = at;
    this.current = false;
    if (reuseDetected) this.detectedReuse = true;
  }
}
