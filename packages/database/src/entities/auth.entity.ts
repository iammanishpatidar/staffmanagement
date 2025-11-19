import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  BeforeInsert,
  BeforeUpdate,
  Index,
  Check,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import * as bcrypt from 'bcrypt';

export enum UserRole {
  STUDENT = 'student',
  ADMIN = 'admin',
  MEMBER = 'member',
}

@Entity('auth')
@Index('idx_auth_role_active', ['role'], { where: 'deleted_at IS NULL' })
@Index('idx_auth_is_verified_active', ['isVerified'], {
  where: 'deleted_at IS NULL',
})
@Check(
  'chk_auth_password_length',
  'password_hash IS NULL OR char_length(password_hash) >= 60',
)
export class Auth {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({
    name: 'email',
    type: 'citext',
    unique: true,
    nullable: false,
  })
  email!: string;

  @Column({
    name: 'password_hash',
    type: 'text',
    nullable: true,
    select: false,
  })
  @Exclude({ toPlainOnly: true })
  passwordHash?: string | null;

  @Column({
    name: 'role',
    type: 'enum',
    enum: UserRole,
    default: UserRole.STUDENT,
    nullable: false,
  })
  role!: UserRole;

  @Column({
    name: 'is_verified',
    type: 'boolean',
    default: false,
    nullable: false,
  })
  isVerified!: boolean;

  @Column({ name: 'last_login', type: 'timestamptz', nullable: true })
  lastLogin?: Date | null;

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

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date | null;

  // OAuth provider fields
  @Column({
    name: 'oauth_provider',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  oauthProvider?: string | null;

  @Column({
    name: 'oauth_provider_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  oauthProviderId?: string | null;

  @OneToOne('UsersProfile', 'auth', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id', referencedColumnName: 'authId' })
  profile?: any;

  @BeforeInsert()
  @BeforeUpdate()
  async normalizeAndHash(): Promise<void> {
    if (this.email) this.email = this.email.trim();
    if (this.passwordHash && !this.isPasswordHashed(this.passwordHash)) {
      this.passwordHash = await this.hashPassword(this.passwordHash);
    }
    // Normalize OAuth fields
    if (this.oauthProvider)
      this.oauthProvider = this.oauthProvider.toLowerCase();
  }

  private async hashPassword(plain: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(plain, saltRounds);
  }

  private isPasswordHashed(value: string): boolean {
    return /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(value);
  }
}
