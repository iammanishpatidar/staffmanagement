import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  Check,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Organization } from './organization.entity.js';
import { Auth } from './auth.entity.js';

export enum GroupType {
  PUBLIC = 'public',
  PRIVATE = 'private',
  RESTRICTED = 'restricted',
}

export enum GroupStatus {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
  SUSPENDED = 'suspended',
}

@Entity('community_groups')
@Index('idx_community_groups_org_id', ['organizationId'])
@Index('idx_community_groups_created_by', ['createdBy'])
@Index('idx_community_groups_slug', ['slug'])
@Index('idx_community_groups_status', ['status'])
@Index('idx_community_groups_type', ['type'])
@Index('idx_community_groups_featured', ['isFeatured'])
@Index('idx_community_groups_created_at', ['createdAt'])
@Index('uniq_community_groups_org_slug', ['organizationId', 'slug'], {
  unique: true,
})
@Check('chk_community_groups_name_nonempty', 'char_length(trim(name)) > 0')
@Check(
  'chk_community_groups_slug_format',
  "slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'",
)
@Check('chk_community_groups_member_count_non_negative', 'member_count >= 0')
@Check(
  'chk_community_groups_max_members_positive',
  'max_members IS NULL OR max_members > 0',
)
export class CommunityGroup {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'organization_id', type: 'uuid', nullable: false })
  organizationId!: string;

  @ManyToOne(() => Organization, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id', referencedColumnName: 'id' })
  organization!: Organization;

  @Column({ name: 'created_by', type: 'uuid', nullable: false })
  createdBy!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'created_by', referencedColumnName: 'id' })
  creator!: Auth;

  @Column({ name: 'name', type: 'varchar', length: 200, nullable: false })
  name!: string;

  @Column({ name: 'slug', type: 'varchar', length: 200, nullable: false })
  slug!: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string | null;

  @Column({
    name: 'type',
    type: 'enum',
    enum: GroupType,
    enumName: 'group_type',
    nullable: false,
    default: GroupType.PRIVATE,
  })
  type!: GroupType;

  @Column({
    name: 'status',
    type: 'enum',
    enum: GroupStatus,
    enumName: 'group_status',
    nullable: false,
    default: GroupStatus.ACTIVE,
  })
  status!: GroupStatus;

  @Column({ name: 'avatar_url', type: 'text', nullable: true })
  avatarUrl?: string | null;

  @Column({ name: 'cover_url', type: 'text', nullable: true })
  coverUrl?: string | null;

  @Column({ name: 'settings', type: 'jsonb', nullable: true, default: '{}' })
  settings?: Record<string, any> | null;

  @Column({ name: 'metadata', type: 'jsonb', nullable: true, default: '{}' })
  metadata?: Record<string, any> | null;

  @Column({
    name: 'member_count',
    type: 'integer',
    nullable: false,
    default: 0,
  })
  memberCount!: number;

  @Column({ name: 'max_members', type: 'integer', nullable: true })
  maxMembers?: number | null;

  @Column({
    name: 'is_featured',
    type: 'boolean',
    nullable: false,
    default: false,
  })
  isFeatured!: boolean;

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

  // Relationships
  @OneToMany('CommunityGroupMember', 'group')
  members!: any[];

  // Helper methods
  get isActive(): boolean {
    return this.status === GroupStatus.ACTIVE && !this.deletedAt;
  }

  get isPublic(): boolean {
    return this.type === GroupType.PUBLIC;
  }

  get isPrivate(): boolean {
    return this.type === GroupType.PRIVATE;
  }

  get isRestricted(): boolean {
    return this.type === GroupType.RESTRICTED;
  }

  get hasReachedMaxMembers(): boolean {
    return this.maxMembers ? this.memberCount >= this.maxMembers : false;
  }

  canJoin(): boolean {
    if (!this.isActive) return false;
    if (this.hasReachedMaxMembers) return false;
    return this.isPublic || this.isRestricted;
  }

  updateMemberCount(count: number): void {
    this.memberCount = Math.max(0, count);
  }

  archive(): void {
    this.status = GroupStatus.ARCHIVED;
  }

  suspend(): void {
    this.status = GroupStatus.SUSPENDED;
  }

  activate(): void {
    this.status = GroupStatus.ACTIVE;
  }
}
