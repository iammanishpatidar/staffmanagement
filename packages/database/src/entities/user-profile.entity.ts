import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Check,
  OneToOne,
  ManyToOne,
  JoinColumn,
  BeforeInsert,
  BeforeUpdate,
  Index,
} from 'typeorm';
import { Auth } from './auth.entity.js';
import { Organization } from './organization.entity.js';

export enum Gender {
  MALE = 'male',
  FEMALE = 'female',
  NON_BINARY = 'non_binary',
  OTHER = 'other',
  PREFER_NOT_TO_SAY = 'prefer_not_to_say',
}

@Entity('users_profile')
@Index('idx_users_profile_auth_id', ['authId'])
@Index('idx_users_profile_organization_id', ['organizationId'], {
  where: 'organization_id IS NOT NULL',
})
@Index('idx_users_profile_first_name', ['firstName'])
@Index('idx_users_profile_last_name', ['lastName'])
@Index('idx_users_profile_phone_number', ['phoneNumber'], {
  where: 'phone_number IS NOT NULL',
})
@Check(
  'chk_users_profile_first_name_nonempty',
  'char_length(trim(first_name)) > 0',
)
@Check(
  'chk_users_profile_last_name_nonempty',
  'char_length(trim(last_name)) > 0',
)
@Check(
  'chk_users_profile_dob_not_future',
  'date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE',
)
@Check(
  'chk_users_profile_phone_format',
  "phone_number IS NULL OR phone_number ~ '^\\+?[0-9]{10,15}$'",
)
export class UsersProfile {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'auth_id', type: 'uuid', nullable: false, unique: true })
  authId!: string;

  @OneToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'auth_id', referencedColumnName: 'id' })
  auth!: Auth;

  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId?: string | null;

  @ManyToOne(() => Organization, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'organization_id', referencedColumnName: 'id' })
  organization?: Organization | null;

  @Column({ name: 'first_name', type: 'varchar', length: 100, nullable: false })
  firstName!: string;

  @Column({ name: 'last_name', type: 'varchar', length: 100, nullable: false })
  lastName!: string;

  @Column({ name: 'phone_number', type: 'varchar', length: 20, nullable: true })
  phoneNumber?: string | null;

  @Column({ name: 'date_of_birth', type: 'date', nullable: true })
  dateOfBirth?: string | null; // keep as string (YYYY-MM-DD) to match DATE cleanly

  @Column({
    name: 'gender',
    type: 'enum',
    enum: Gender,
    enumName: 'gender_t',
    nullable: true,
  })
  gender?: Gender | null;

  @Column({ name: 'avatar_url', type: 'text', nullable: true })
  avatarUrl?: string | null;

  @Column({ name: 'bio', type: 'text', nullable: true })
  bio?: string | null;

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
  normalize(): void {
    // trim names
    if (typeof this.firstName === 'string')
      this.firstName = this.firstName.trim();
    if (typeof this.lastName === 'string') this.lastName = this.lastName.trim();

    // normalize empty strings -> null for optional fields
    const scrub = (v?: string | null) =>
      typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v;

    this.phoneNumber = scrub(this.phoneNumber) ?? null;
    this.avatarUrl = scrub(this.avatarUrl) ?? null;
    this.bio = scrub(this.bio) ?? null;
  }
}
