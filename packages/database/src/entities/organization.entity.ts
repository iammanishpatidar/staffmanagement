import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Check,
  Index,
  ManyToOne,
  JoinColumn,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import { Auth } from './auth.entity.js';

export enum OrganizationType {
  INSTITUTE = 'institute',
  CORPORATE = 'corporate',
}

@Entity('organization')
@Index('uniq_org_auth_slug', ['authId', 'slug'], { unique: true })
@Index('idx_org_auth_id', ['authId'])
@Index('idx_org_contact_email', ['contactEmail'], {
  where: 'contact_email IS NOT NULL',
})
@Index('idx_org_created_at', ['createdAt'])
@Check('chk_org_name_nonempty', 'char_length(trim(name)) > 0')
@Check('chk_org_slug_format', "slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'")
@Check(
  'chk_org_sector_nonempty_items',
  `sector IS NOT NULL
   AND cardinality(sector) > 0`,
)
@Check('chk_org_phone_format', "phone IS NULL OR phone ~ '^\\+?[0-9]{10,15}$'")
@Check(
  'chk_org_contact_email_format',
  "contact_email IS NULL OR contact_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'",
)
@Check('chk_org_website_format', "website IS NULL OR website ~* '^(https?:)//'")
export class Organization {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'auth_id', type: 'uuid', nullable: false })
  authId!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'auth_id', referencedColumnName: 'id' })
  auth!: Auth;

  @Column({
    name: 'org_type',
    type: 'enum',
    enum: OrganizationType,
    nullable: false,
  })
  type!: OrganizationType;

  @Column({ name: 'name', type: 'varchar', length: 200, nullable: false })
  name!: string;

  @Column({ name: 'slug', type: 'varchar', length: 200, nullable: false })
  slug!: string;

  @Column({ name: 'website', type: 'text', nullable: true })
  website?: string | null;

  @Column({ name: 'sector', type: 'text', array: true, nullable: false })
  sector!: string[];

  @Column({ name: 'logo', type: 'text', nullable: true })
  logo?: string | null;

  @Column({ name: 'phone', type: 'varchar', length: 20, nullable: true })
  phone?: string | null;

  @Column({ name: 'contact_email', type: 'citext', nullable: true })
  contactEmail?: string | null;

  @Column({ name: 'address', type: 'text', nullable: true })
  address?: string | null;

  @Column({ name: 'metadata', type: 'jsonb', nullable: true })
  metadata?: Record<string, any> | null;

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
    const toNullIfEmpty = (v?: string | null) =>
      typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : (v ?? null);

    if (typeof this.name === 'string') this.name = this.name.trim();

    if (typeof this.slug === 'string') {
      const trimmed = this.slug.trim();
      this.slug = trimmed
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-{2,}/g, '-')
        .replace(/^-+|-+$/g, '');
    }

    // CHANGED: normalize sector array -> trim, lowercase, remove blanks, dedupe
    if (Array.isArray(this.sector)) {
      const cleaned = this.sector
        .map((d) => (typeof d === 'string' ? d.trim().toLowerCase() : ''))
        .filter((d) => d !== '');
      // optional dedupe to keep data tidy (DB allows duplicates but makes no sense)
      this.sector = Array.from(new Set(cleaned));
    }

    this.website = toNullIfEmpty(this.website);
    this.logo = toNullIfEmpty(this.logo);
    this.phone = toNullIfEmpty(this.phone);
    this.contactEmail = toNullIfEmpty(this.contactEmail)?.toLowerCase() ?? null;
    this.address = toNullIfEmpty(this.address);
  }
}
