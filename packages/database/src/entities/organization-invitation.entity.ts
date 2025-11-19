import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Check,
} from 'typeorm';
import { Organization } from './organization.entity.js';
import { Auth } from './auth.entity.js';

export enum InvitationStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  DECLINED = 'declined',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
}

@Entity('organization_invitations')
@Index(['organizationId'])
@Index(['invitedByAuthId'])
@Index(['email'])
@Index(['status'])
@Index(['expiresAt'])
@Index(['createdAt'])
@Index(['organizationId', 'status', 'createdAt'])
@Index(['email', 'status'])
@Index(['status', 'expiresAt'], { where: "status = 'pending'" })
@Check(`"email" ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'`)
@Check(`"expires_at" > "created_at"`)
@Check(`"accepted_at" IS NULL OR "accepted_at" >= "created_at"`)
@Check(`"declined_at" IS NULL OR "declined_at" >= "created_at"`)
@Check(`"cancelled_at" IS NULL OR "cancelled_at" >= "created_at"`)
@Check(`
  ("status" = 'pending' AND "accepted_at" IS NULL AND "declined_at" IS NULL AND "cancelled_at" IS NULL) OR
  ("status" = 'accepted' AND "accepted_at" IS NOT NULL AND "declined_at" IS NULL AND "cancelled_at" IS NULL) OR
  ("status" = 'declined' AND "accepted_at" IS NULL AND "declined_at" IS NOT NULL AND "cancelled_at" IS NULL) OR
  ("status" = 'expired' AND "accepted_at" IS NULL AND "declined_at" IS NULL AND "cancelled_at" IS NULL) OR
  ("status" = 'cancelled' AND "accepted_at" IS NULL AND "declined_at" IS NULL AND "cancelled_at" IS NOT NULL)
`)
@Check(`"invitation_token" ~ '^[A-Za-z0-9_-]{32,255}$'`)
@Check(`"message" IS NULL OR char_length("message") <= 1000`)
export class OrganizationInvitation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ type: 'citext' })
  email: string;

  @Column({ name: 'invited_by_auth_id', type: 'uuid' })
  invitedByAuthId: string;

  @Column({
    type: 'enum',
    enum: InvitationStatus,
    default: InvitationStatus.PENDING,
  })
  status: InvitationStatus;

  @Column({
    name: 'invitation_token',
    type: 'varchar',
    length: 255,
    unique: true,
  })
  invitationToken: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'accepted_at', type: 'timestamptz', nullable: true })
  acceptedAt: Date | null;

  @Column({ name: 'declined_at', type: 'timestamptz', nullable: true })
  declinedAt: Date | null;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'text', nullable: true })
  message: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => Organization, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'invited_by_auth_id' })
  invitedBy: Auth;

  isExpired(): boolean {
    return this.expiresAt < new Date();
  }

  canBeAccepted(): boolean {
    return this.status === InvitationStatus.PENDING && !this.isExpired();
  }

  canBeDeclined(): boolean {
    return this.status === InvitationStatus.PENDING && !this.isExpired();
  }

  canBeCancelled(): boolean {
    return this.status === InvitationStatus.PENDING;
  }

  getAgeInDays(): number {
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - this.createdAt.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  getDaysUntilExpiration(): number {
    const now = new Date();
    const diffTime = this.expiresAt.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }
}
