import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import { Auth } from './auth.entity.js';
import * as crypto from 'crypto';

@Entity('password_reset')
@Index('idx_password_reset_token', ['token'], { unique: true })
@Index('idx_password_reset_auth_id', ['authId'])
@Index('idx_password_reset_expires_at', ['expiresAt'])
@Index('idx_password_reset_used_at', ['usedAt'])
export class PasswordReset {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'auth_id', type: 'uuid', nullable: false })
  authId!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'auth_id', referencedColumnName: 'id' })
  auth!: Auth;

  @Column({
    name: 'token',
    type: 'varchar',
    length: 255,
    nullable: false,
    unique: true,
  })
  token!: string;

  @Column({ name: 'token_hash', type: 'text', nullable: false, select: false })
  tokenHash!: string;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: false })
  expiresAt!: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt?: Date | null;

  @Column({ name: 'attempts_used', type: 'int', default: 0, nullable: false })
  attemptsUsed!: number;

  @Column({ name: 'max_attempts', type: 'int', default: 3, nullable: false })
  maxAttempts!: number;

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

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  updatedAt!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  validateData(): void {
    // Ensure token is properly formatted
    if (this.token && typeof this.token === 'string') {
      this.token = this.token.trim();
    }

    // Ensure user agent is within limits
    if (this.userAgent && this.userAgent.length > 1000) {
      this.userAgent = this.userAgent.substring(0, 1000);
    }

    // Ensure attempts don't exceed max
    if (this.attemptsUsed > this.maxAttempts) {
      this.attemptsUsed = this.maxAttempts;
    }
  }

  /**
   * Check if the reset token is still valid
   */
  isValid(): boolean {
    const now = new Date();
    return (
      !this.usedAt &&
      now < this.expiresAt &&
      this.attemptsUsed < this.maxAttempts
    );
  }

  /**
   * Check if the reset token is expired
   */
  isExpired(): boolean {
    return new Date() > this.expiresAt;
  }

  /**
   * Check if the reset token has been used
   */
  isUsed(): boolean {
    return !!this.usedAt;
  }

  /**
   * Check if max attempts have been reached
   */
  hasMaxAttemptsReached(): boolean {
    return this.attemptsUsed >= this.maxAttempts;
  }

  /**
   * Generate a secure reset token
   */
  static generateSecureToken(): string {
    // Generate a cryptographically secure random token
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Hash the token for secure storage
   */
  static async hashToken(token: string): Promise<string> {
    return new Promise((resolve, reject) => {
      crypto.pbkdf2(
        token,
        'password-reset-salt',
        100000,
        64,
        'sha512',
        (err, derivedKey) => {
          if (err) reject(err);
          else resolve(derivedKey.toString('hex'));
        },
      );
    });
  }

  /**
   * Verify a token against the stored hash
   */
  static async verifyToken(token: string, hash: string): Promise<boolean> {
    try {
      const hashedToken = await this.hashToken(token);
      return hashedToken === hash;
    } catch {
      return false;
    }
  }
}
