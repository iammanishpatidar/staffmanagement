import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Check,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Auth } from './auth.entity.js';

export enum GroupRole {
  ADMIN = 'admin',
  MODERATOR = 'moderator',
  MEMBER = 'member',
}

export enum GroupMemberStatus {
  ACTIVE = 'active',
  PENDING = 'pending',
  SUSPENDED = 'suspended',
  LEFT = 'left',
}

@Entity('community_group_members')
@Index('idx_community_group_members_group_id', ['groupId'])
@Index('idx_community_group_members_user_id', ['userId'])
@Index('idx_community_group_members_role', ['role'])
@Index('idx_community_group_members_status', ['status'])
@Index('idx_community_group_members_joined_at', ['joinedAt'])
@Index('idx_community_group_members_last_active', ['lastActiveAt'])
@Index('uniq_community_group_members_group_user', ['groupId', 'userId'], {
  unique: true,
})
@Check(
  'chk_community_group_members_left_after_joined',
  'left_at IS NULL OR left_at >= joined_at',
)
@Check(
  'chk_community_group_members_last_active_after_joined',
  'last_active_at IS NULL OR last_active_at >= joined_at',
)
export class CommunityGroupMember {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'group_id', type: 'uuid', nullable: false })
  groupId!: string;

  @ManyToOne('CommunityGroup', 'members', {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'group_id', referencedColumnName: 'id' })
  group!: any;

  @Column({ name: 'user_id', type: 'uuid', nullable: false })
  userId!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', referencedColumnName: 'id' })
  user!: Auth;

  @Column({
    name: 'role',
    type: 'enum',
    enum: GroupRole,
    enumName: 'group_role',
    nullable: false,
    default: GroupRole.MEMBER,
  })
  role!: GroupRole;

  @Column({
    name: 'status',
    type: 'enum',
    enum: GroupMemberStatus,
    enumName: 'group_member_status',
    nullable: false,
    default: GroupMemberStatus.ACTIVE,
  })
  status!: GroupMemberStatus;

  @Column({ name: 'permissions', type: 'jsonb', nullable: true, default: '{}' })
  permissions?: Record<string, any> | null;

  @Column({
    name: 'joined_at',
    type: 'timestamptz',
    nullable: false,
    default: () => 'now()',
  })
  joinedAt!: Date;

  @Column({ name: 'last_active_at', type: 'timestamptz', nullable: true })
  lastActiveAt?: Date | null;

  @Column({ name: 'left_at', type: 'timestamptz', nullable: true })
  leftAt?: Date | null;

  @Column({ name: 'invited_by', type: 'uuid', nullable: true })
  invitedBy?: string | null;

  @ManyToOne(() => Auth, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'invited_by', referencedColumnName: 'id' })
  inviter?: Auth | null;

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

  // Helper methods
  get isActive(): boolean {
    return this.status === GroupMemberStatus.ACTIVE;
  }

  get isPending(): boolean {
    return this.status === GroupMemberStatus.PENDING;
  }

  get isSuspended(): boolean {
    return this.status === GroupMemberStatus.SUSPENDED;
  }

  get hasLeft(): boolean {
    return this.status === GroupMemberStatus.LEFT;
  }

  get isAdmin(): boolean {
    return this.role === GroupRole.ADMIN;
  }

  get isModerator(): boolean {
    return this.role === GroupRole.MODERATOR;
  }

  get isMember(): boolean {
    return this.role === GroupRole.MEMBER;
  }

  get canManageMembers(): boolean {
    return this.isAdmin || this.isModerator;
  }

  get canManageGroup(): boolean {
    return this.isAdmin;
  }

  get canPostAssessments(): boolean {
    return this.isAdmin || this.isModerator;
  }

  get canInviteMembers(): boolean {
    return this.isAdmin || this.isModerator;
  }

  markActive(): void {
    this.status = GroupMemberStatus.ACTIVE;
    this.lastActiveAt = new Date();
  }

  markPending(): void {
    this.status = GroupMemberStatus.PENDING;
  }

  suspend(): void {
    this.status = GroupMemberStatus.SUSPENDED;
  }

  leave(): void {
    this.status = GroupMemberStatus.LEFT;
    this.leftAt = new Date();
  }

  promoteToAdmin(): void {
    this.role = GroupRole.ADMIN;
  }

  promoteToModerator(): void {
    this.role = GroupRole.MODERATOR;
  }

  demoteToMember(): void {
    this.role = GroupRole.MEMBER;
  }

  updateLastActive(): void {
    if (this.isActive) {
      this.lastActiveAt = new Date();
    }
  }

  hasPermission(permission: string): boolean {
    if (!this.permissions) return false;
    return this.permissions[permission] === true;
  }

  setPermission(permission: string, value: boolean): void {
    if (!this.permissions) {
      this.permissions = {};
    }
    this.permissions[permission] = value;
  }

  removePermission(permission: string): void {
    if (this.permissions) {
      delete this.permissions[permission];
    }
  }
}
