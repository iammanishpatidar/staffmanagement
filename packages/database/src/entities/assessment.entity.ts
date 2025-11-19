import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
  Check,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import { Organization } from './organization.entity.js';
import { Auth } from './auth.entity.js';

/**
 * Assessment category enum
 * Defines the type of assessment based on skill domain
 */
export enum AssessmentCategory {
  APTITUDE = 'aptitude',
  SOFT_SKILLS = 'soft_skills',
  TECHNICAL = 'technical',
  COMMUNICATION = 'communication',
}

/**
 * Assessment type enum
 * Defines the format/method of assessment
 */
export enum AssessmentType {
  MCQ = 'mcq',
  WRITTEN = 'written',
  AI_MOCK_INTERVIEW = 'ai_mock_interview',
}

/**
 * Assessment creation method enum
 * Defines how the assessment was created
 */
export enum AssessmentCreationMethod {
  MANUAL = 'manual',
  AI_GENERATED = 'ai_generated',
  HYBRID = 'hybrid',
}

/**
 * Assessment difficulty level enum
 * Defines the complexity level of the assessment
 */
export enum AssessmentDifficultyLevel {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard',
  EXPERT = 'expert',
}

/**
 * Assessment settings interface
 * Defines the structure of the settings JSONB field
 */
export interface AssessmentSettings {
  allowReview?: boolean;
  showResults?: boolean;
  randomizeQuestions?: boolean;
  randomizeOptions?: boolean;
  timeLimit?: number;
  allowPause?: boolean;
  requireFullScreen?: boolean;
  allowTabSwitch?: boolean;
  proctoringEnabled?: boolean;
  [key: string]: any;
}

/**
 * Assessment AI configuration interface
 * Defines the structure of the AI config JSONB field
 */
export interface AssessmentAIConfig {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  promptTemplate?: string;
  evaluationCriteria?: string[];
  [key: string]: any;
}

/**
 * Assessment metadata interface
 * Defines the structure of the metadata JSONB field
 */
export interface AssessmentMetadata {
  tags?: string[];
  version?: string;
  source?: string;
  [key: string]: any;
}

/**
 * Assessment Entity
 * Represents an assessment/test that can be assigned to users
 *
 * @class Assessment
 * @implements {Entity}
 */
@Entity('assessments')
@Index('idx_assessments_org_id', ['organizationId'])
@Index('idx_assessments_created_by', ['createdBy'])
@Index('idx_assessments_category', ['category'])
@Index('idx_assessments_type', ['assessmentType'])
@Index('idx_assessments_difficulty', ['difficultyLevel'])
@Index('idx_assessments_published', ['isPublished'])
@Index('idx_assessments_active', ['isActive'])
@Index('uniq_assessments_org_slug', ['organizationId', 'slug'], {
  unique: true,
})
@Check('chk_assessments_title_nonempty', 'char_length(trim(title)) > 0')
@Check('chk_assessments_slug_format', "slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'")
@Check(
  'chk_assessments_duration_positive',
  'duration_minutes IS NULL OR duration_minutes > 0',
)
@Check(
  'chk_assessments_total_questions_nonnegative',
  'total_questions IS NULL OR total_questions >= 0',
)
@Check(
  'chk_assessments_passing_score_range',
  'passing_score IS NULL OR (passing_score >= 0 AND passing_score <= 100)',
)
@Check(
  'chk_assessments_schedule_order',
  'scheduled_end_at IS NULL OR scheduled_start_at IS NULL OR scheduled_end_at >= scheduled_start_at',
)
export class Assessment {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'organization_id', type: 'uuid', nullable: false })
  organizationId!: string;

  @ManyToOne(() => Organization, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id', referencedColumnName: 'id' })
  organization!: Organization;

  @Column({ name: 'domain', type: 'varchar', length: 200, nullable: true })
  domain?: string | null;

  @Column({
    name: 'category',
    type: 'enum',
    enum: AssessmentCategory,
    nullable: false,
  })
  category!: AssessmentCategory;

  @Column({ name: 'created_by', type: 'uuid', nullable: false })
  createdBy!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'created_by', referencedColumnName: 'id' })
  creator!: Auth;

  @Column({ name: 'title', type: 'varchar', length: 200, nullable: false })
  title!: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string | null;

  @Column({ name: 'slug', type: 'varchar', length: 200, nullable: false })
  slug!: string;

  @Column({ name: 'instruction', type: 'text', nullable: true })
  instruction?: string | null;

  @Column({
    name: 'assessment_type',
    type: 'enum',
    enum: AssessmentType,
    nullable: false,
  })
  assessmentType!: AssessmentType;

  @Column({
    name: 'creation_method',
    type: 'enum',
    enum: AssessmentCreationMethod,
    nullable: false,
    default: AssessmentCreationMethod.MANUAL,
  })
  creationMethod!: AssessmentCreationMethod;

  @Column({
    name: 'difficulty_level',
    type: 'enum',
    enum: AssessmentDifficultyLevel,
    nullable: false,
    default: AssessmentDifficultyLevel.MEDIUM,
  })
  difficultyLevel!: AssessmentDifficultyLevel;

  @Column({ name: 'duration_minutes', type: 'integer', nullable: true })
  durationMinutes?: number | null;

  @Column({ name: 'total_questions', type: 'integer', nullable: true })
  totalQuestions?: number | null;

  @Column({
    name: 'passing_score',
    type: 'decimal',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  passingScore?: number | null;

  @Column({ name: 'max_attempts', type: 'integer', nullable: true })
  maxAttempts?: number | null;

  @Column({
    name: 'is_published',
    type: 'boolean',
    nullable: false,
    default: false,
  })
  isPublished!: boolean;

  @Column({
    name: 'is_active',
    type: 'boolean',
    nullable: false,
    default: true,
  })
  isActive!: boolean;

  @Column({
    name: 'scheduled_start_at',
    type: 'timestamptz',
    nullable: true,
  })
  scheduledStartAt?: Date | null;

  @Column({
    name: 'scheduled_end_at',
    type: 'timestamptz',
    nullable: true,
  })
  scheduledEndAt?: Date | null;

  @Column({
    name: 'settings',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  settings?: AssessmentSettings | null;

  @Column({
    name: 'ai_config',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  aiConfig?: AssessmentAIConfig | null;

  @Column({
    name: 'metadata',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  metadata?: AssessmentMetadata | null;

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
  @OneToMany('AssessmentQuestion', 'assessment')
  questions!: any[];

  @OneToMany('AssessmentAttempt', 'assessment')
  attempts!: any[];

  @OneToMany('AssessmentAnalytics', 'assessment')
  analytics!: any[];

  /**
   * Normalize and validate data before insert/update
   */
  @BeforeInsert()
  @BeforeUpdate()
  normalize(): void {
    // Normalize title
    if (typeof this.title === 'string') {
      this.title = this.title.trim();
    }

    // Normalize slug - convert to lowercase, replace spaces/special chars with hyphens
    if (typeof this.slug === 'string') {
      const trimmed = this.slug.trim();
      this.slug = trimmed
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-{2,}/g, '-')
        .replace(/^-+|-+$/g, '');
    }

    // Normalize domain
    if (typeof this.domain === 'string') {
      const trimmed = this.domain.trim();
      this.domain = trimmed === '' ? null : trimmed;
    }

    // Normalize description
    if (typeof this.description === 'string') {
      const trimmed = this.description.trim();
      this.description = trimmed === '' ? null : trimmed;
    }

    // Normalize instruction
    if (typeof this.instruction === 'string') {
      const trimmed = this.instruction.trim();
      this.instruction = trimmed === '' ? null : trimmed;
    }

    // Ensure settings is an object
    if (this.settings === null || this.settings === undefined) {
      this.settings = {};
    }

    // Ensure aiConfig is an object
    if (this.aiConfig === null || this.aiConfig === undefined) {
      this.aiConfig = {};
    }

    // Ensure metadata is an object
    if (this.metadata === null || this.metadata === undefined) {
      this.metadata = {};
    }
  }

  /**
   * Check if assessment is currently available (within scheduled time range)
   */
  isCurrentlyAvailable(): boolean {
    if (!this.isActive || !this.isPublished) {
      return false;
    }

    const now = new Date();

    if (this.scheduledStartAt && now < this.scheduledStartAt) {
      return false;
    }

    if (this.scheduledEndAt && now > this.scheduledEndAt) {
      return false;
    }

    return true;
  }

  /**
   * Check if assessment is scheduled for future
   */
  isScheduledForFuture(): boolean {
    if (!this.scheduledStartAt) {
      return false;
    }

    return new Date() < this.scheduledStartAt;
  }

  /**
   * Check if assessment has expired (past scheduled end date)
   */
  hasExpired(): boolean {
    if (!this.scheduledEndAt) {
      return false;
    }

    return new Date() > this.scheduledEndAt;
  }

  /**
   * Check if assessment can be taken (active, published, and within schedule)
   */
  canBeTaken(): boolean {
    return this.isActive && this.isPublished && this.isCurrentlyAvailable();
  }

  /**
   * Get duration in milliseconds
   */
  getDurationInMilliseconds(): number | null {
    if (!this.durationMinutes) {
      return null;
    }

    return this.durationMinutes * 60 * 1000;
  }

  /**
   * Get formatted duration string
   */
  getFormattedDuration(): string | null {
    if (!this.durationMinutes) {
      return null;
    }

    const hours = Math.floor(this.durationMinutes / 60);
    const minutes = this.durationMinutes % 60;

    if (hours > 0 && minutes > 0) {
      return `${hours}h ${minutes}m`;
    } else if (hours > 0) {
      return `${hours}h`;
    } else {
      return `${minutes}m`;
    }
  }

  /**
   * Check if assessment has unlimited attempts
   */
  hasUnlimitedAttempts(): boolean {
    return this.maxAttempts === null || this.maxAttempts === undefined;
  }

  /**
   * Check if passing score is required
   */
  hasPassingScore(): boolean {
    return (
      this.passingScore !== null &&
      this.passingScore !== undefined &&
      this.passingScore > 0
    );
  }

  /**
   * Get status string based on current state
   */
  getStatus(): 'draft' | 'scheduled' | 'active' | 'expired' | 'inactive' {
    if (!this.isActive) {
      return 'inactive';
    }

    if (!this.isPublished) {
      return 'draft';
    }

    if (this.isScheduledForFuture()) {
      return 'scheduled';
    }

    if (this.hasExpired()) {
      return 'expired';
    }

    return 'active';
  }
}
