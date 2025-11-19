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
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import { Assessment } from './assessment.entity.js';
import { Auth } from './auth.entity.js';

/**
 * Assessment attempt status enum
 * Defines the current state of the assessment attempt
 */
export enum AssessmentAttemptStatus {
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  SUBMITTED = 'submitted',
  ABANDONED = 'abandoned',
  TIMED_OUT = 'timed_out',
}

/**
 * Answer data structure for MCQ questions
 */
export interface MCQAnswerData {
  selectedOptions?: string[]; // Array of option IDs
  selectedOption?: string; // Single option ID (for single choice)
  isCorrect?: boolean;
  [key: string]: any;
}

/**
 * Answer data structure for code questions
 */
export interface CodeAnswerData {
  code?: string;
  language?: string;
  testResults?: Array<{
    testCase: number;
    passed: boolean;
    output?: string;
    expected?: string;
    error?: string;
  }>;
  passed?: number;
  total?: number;
  [key: string]: any;
}

/**
 * Answer data structure for written/text questions
 */
export interface WrittenAnswerData {
  text?: string;
  wordCount?: number;
  [key: string]: any;
}

/**
 * Answer data structure for AI interview questions
 */
export interface AIInterviewAnswerData {
  transcript?: string;
  audioUrl?: string;
  duration?: number;
  [key: string]: any;
}

/**
 * Union type for all answer data structures
 */
export type AnswerData =
  | MCQAnswerData
  | CodeAnswerData
  | WrittenAnswerData
  | AIInterviewAnswerData
  | Record<string, any>;

/**
 * Answers snapshot structure
 * Maps question IDs to their answer data
 */
export interface AnswersSnapshot {
  [questionId: string]: {
    answerText?: string;
    answerData?: AnswerData;
    timeSpent?: number;
    [key: string]: any;
  };
}

/**
 * AI feedback structure
 */
export interface AIFeedback {
  overall?: {
    score?: number;
    feedback?: string;
    strengths?: string[];
    weaknesses?: string[];
  };
  byQuestion?: {
    [questionId: string]: {
      score?: number;
      feedback?: string;
      suggestions?: string[];
    };
  };
  [key: string]: any;
}

/**
 * Assessment attempt metadata interface
 * Defines the structure of the metadata JSONB field
 */
export interface AssessmentAttemptMetadata {
  ipAddress?: string;
  userAgent?: string;
  deviceInfo?: string;
  browserInfo?: string;
  [key: string]: any;
}

/**
 * Assessment Attempt Entity
 * Represents a user's attempt to complete an assessment
 *
 * @class AssessmentAttempt
 * @implements {Entity}
 */
@Entity('assessment_attempts')
@Index('idx_assessment_attempts_assessment_id', ['assessmentId'])
@Index('idx_assessment_attempts_user_id', ['userId'])
@Index('idx_assessment_attempts_status', ['status'])
@Index('idx_assessment_attempts_is_passed', ['isPassed'])
@Index('idx_assessment_attempts_created_at', ['createdAt'])
@Index('idx_assessment_attempts_submitted_at', ['submittedAt'])
@Index(
  'uniq_assessment_attempts_user_assessment_attempt',
  ['assessmentId', 'userId', 'attemptNumber'],
  { unique: true },
)
@Check('chk_assessment_attempts_attempt_number_positive', 'attempt_number > 0')
@Check(
  'chk_assessment_attempts_time_spent_nonnegative',
  'time_spent_seconds IS NULL OR time_spent_seconds >= 0',
)
@Check(
  'chk_assessment_attempts_score_range',
  'score IS NULL OR (score >= 0 AND score <= 100)',
)
@Check(
  'chk_assessment_attempts_submission_after_start',
  'submitted_at IS NULL OR submitted_at >= started_at',
)
export class AssessmentAttempt {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'assessment_id', type: 'uuid', nullable: false })
  assessmentId!: string;

  @ManyToOne(() => Assessment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assessment_id', referencedColumnName: 'id' })
  assessment!: Assessment;

  @Column({ name: 'user_id', type: 'uuid', nullable: false })
  userId!: string;

  @ManyToOne(() => Auth, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', referencedColumnName: 'id' })
  user!: Auth;

  @Column({
    name: 'attempt_number',
    type: 'integer',
    nullable: false,
    default: 1,
  })
  attemptNumber!: number;

  @Column({
    name: 'status',
    type: 'enum',
    enum: AssessmentAttemptStatus,
    nullable: false,
    default: AssessmentAttemptStatus.IN_PROGRESS,
  })
  status!: AssessmentAttemptStatus;

  @Column({
    name: 'started_at',
    type: 'timestamptz',
    nullable: false,
    default: () => 'now()',
  })
  startedAt!: Date;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt?: Date | null;

  @Column({ name: 'time_spent_seconds', type: 'integer', nullable: true })
  timeSpentSeconds?: number | null;

  @Column({
    name: 'score',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  score?: number | null;

  @Column({
    name: 'is_passed',
    type: 'boolean',
    nullable: false,
    default: false,
  })
  isPassed!: boolean;

  @Column({
    name: 'answers',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  answers?: AnswersSnapshot | null;

  @Column({
    name: 'ai_feedback',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  aiFeedback?: AIFeedback | null;

  @Column({
    name: 'evaluation_status',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  evaluationStatus?: string | null;

  @Column({ name: 'evaluated_by', type: 'uuid', nullable: true })
  evaluatedBy?: string | null;

  @ManyToOne(() => Auth, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'evaluated_by', referencedColumnName: 'id' })
  evaluator?: Auth | null;

  @Column({ name: 'evaluated_at', type: 'timestamptz', nullable: true })
  evaluatedAt?: Date | null;

  @Column({ name: 'evaluation_notes', type: 'text', nullable: true })
  evaluationNotes?: string | null;

  @Column({
    name: 'metadata',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  metadata?: AssessmentAttemptMetadata | null;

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

  /**
   * Normalize and validate data before insert/update
   */
  @BeforeInsert()
  @BeforeUpdate()
  normalize(): void {
    // Normalize evaluation notes
    if (typeof this.evaluationNotes === 'string') {
      const trimmed = this.evaluationNotes.trim();
      this.evaluationNotes = trimmed === '' ? null : trimmed;
    }

    // Ensure answers is an object
    if (this.answers === null || this.answers === undefined) {
      this.answers = {};
    }

    // Ensure aiFeedback is an object
    if (this.aiFeedback === null || this.aiFeedback === undefined) {
      this.aiFeedback = {};
    }

    // Ensure metadata is an object
    if (this.metadata === null || this.metadata === undefined) {
      this.metadata = {};
    }
  }

  /**
   * Check if attempt is in progress
   */
  isInProgress(): boolean {
    return this.status === AssessmentAttemptStatus.IN_PROGRESS;
  }

  /**
   * Check if attempt is completed
   */
  isCompleted(): boolean {
    return this.status === AssessmentAttemptStatus.COMPLETED;
  }

  /**
   * Check if attempt is submitted
   */
  isSubmitted(): boolean {
    return this.status === AssessmentAttemptStatus.SUBMITTED;
  }

  /**
   * Check if attempt is abandoned
   */
  isAbandoned(): boolean {
    return this.status === AssessmentAttemptStatus.ABANDONED;
  }

  /**
   * Check if attempt timed out
   */
  isTimedOut(): boolean {
    return this.status === AssessmentAttemptStatus.TIMED_OUT;
  }

  /**
   * Check if attempt is finished (submitted, completed, abandoned, or timed out)
   */
  isFinished(): boolean {
    return (
      this.isSubmitted() ||
      this.isCompleted() ||
      this.isAbandoned() ||
      this.isTimedOut()
    );
  }

  /**
   * Check if attempt has been submitted
   */
  hasBeenSubmitted(): boolean {
    return this.submittedAt !== null && this.submittedAt !== undefined;
  }

  /**
   * Check if attempt has been evaluated
   */
  hasBeenEvaluated(): boolean {
    return (
      this.evaluatedAt !== null &&
      this.evaluatedAt !== undefined &&
      this.evaluatedBy !== null &&
      this.evaluatedBy !== undefined
    );
  }

  /**
   * Check if attempt has a score
   */
  hasScore(): boolean {
    return this.score !== null && this.score !== undefined && this.score >= 0;
  }

  /**
   * Get score as number (converts decimal to number)
   */
  getScoreAsNumber(): number {
    if (!this.hasScore()) {
      return 0;
    }

    return typeof this.score === 'number'
      ? this.score
      : parseFloat(String(this.score));
  }

  /**
   * Check if attempt has time spent recorded
   */
  hasTimeSpent(): boolean {
    return (
      this.timeSpentSeconds !== null &&
      this.timeSpentSeconds !== undefined &&
      this.timeSpentSeconds >= 0
    );
  }

  /**
   * Get time spent in milliseconds
   */
  getTimeSpentInMilliseconds(): number | null {
    if (!this.hasTimeSpent()) {
      return null;
    }

    return this.timeSpentSeconds! * 1000;
  }

  /**
   * Get formatted time spent string
   */
  getFormattedTimeSpent(): string | null {
    if (!this.hasTimeSpent()) {
      return null;
    }

    const totalSeconds = this.timeSpentSeconds!;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Calculate time spent from started_at to now (or submitted_at if submitted)
   */
  calculateTimeSpent(): number {
    const endTime = this.submittedAt || new Date();
    const diffTime = endTime.getTime() - this.startedAt.getTime();
    return Math.floor(diffTime / 1000); // Return in seconds
  }

  /**
   * Get duration in seconds (time between started_at and submitted_at)
   */
  getDurationInSeconds(): number | null {
    if (!this.hasBeenSubmitted()) {
      return null;
    }

    return this.calculateTimeSpent();
  }

  /**
   * Mark attempt as submitted
   */
  markAsSubmitted(at?: Date): void {
    this.status = AssessmentAttemptStatus.SUBMITTED;
    this.submittedAt = at || new Date();

    // Auto-calculate time spent if not already set
    if (!this.hasTimeSpent()) {
      this.timeSpentSeconds = this.calculateTimeSpent();
    }
  }

  /**
   * Mark attempt as completed
   */
  markAsCompleted(at?: Date): void {
    this.status = AssessmentAttemptStatus.COMPLETED;
    if (!this.submittedAt) {
      this.submittedAt = at || new Date();
    }

    // Auto-calculate time spent if not already set
    if (!this.hasTimeSpent()) {
      this.timeSpentSeconds = this.calculateTimeSpent();
    }
  }

  /**
   * Mark attempt as abandoned
   */
  markAsAbandoned(at?: Date): void {
    this.status = AssessmentAttemptStatus.ABANDONED;
    if (!this.submittedAt) {
      this.submittedAt = at || new Date();
    }

    // Auto-calculate time spent if not already set
    if (!this.hasTimeSpent()) {
      this.timeSpentSeconds = this.calculateTimeSpent();
    }
  }

  /**
   * Mark attempt as timed out
   */
  markAsTimedOut(at?: Date): void {
    this.status = AssessmentAttemptStatus.TIMED_OUT;
    if (!this.submittedAt) {
      this.submittedAt = at || new Date();
    }

    // Auto-calculate time spent if not already set
    if (!this.hasTimeSpent()) {
      this.timeSpentSeconds = this.calculateTimeSpent();
    }
  }

  /**
   * Mark attempt as evaluated
   */
  markAsEvaluated(evaluatorId: string, notes?: string, at?: Date): void {
    this.evaluatedBy = evaluatorId;
    this.evaluatedAt = at || new Date();
    if (notes) {
      this.evaluationNotes = notes;
    }
  }

  /**
   * Set score and determine if passed based on assessment passing score
   */
  setScore(score: number, passingScore?: number | null): void {
    this.score = Math.max(0, Math.min(100, score)); // Clamp between 0 and 100

    if (passingScore !== null && passingScore !== undefined) {
      this.isPassed = this.getScoreAsNumber() >= passingScore;
    }
  }

  /**
   * Get answer for a specific question
   */
  getAnswerForQuestion(questionId: string): AnswersSnapshot[string] | null {
    if (!this.answers || !this.answers[questionId]) {
      return null;
    }

    return this.answers[questionId];
  }

  /**
   * Set answer for a specific question
   */
  setAnswerForQuestion(
    questionId: string,
    answer: AnswersSnapshot[string],
  ): void {
    if (!this.answers) {
      this.answers = {};
    }

    this.answers[questionId] = answer;
  }

  /**
   * Get AI feedback for overall attempt
   */
  getOverallAIFeedback(): AIFeedback['overall'] | null {
    if (!this.aiFeedback || !this.aiFeedback.overall) {
      return null;
    }

    return this.aiFeedback.overall;
  }

  /**
   * Get AI feedback for a specific question
   */
  getAIFeedbackForQuestion(
    questionId: string,
  ): AIFeedback['byQuestion'] extends Record<string, infer T>
    ? T | null
    : null {
    if (
      !this.aiFeedback ||
      !this.aiFeedback.byQuestion ||
      !this.aiFeedback.byQuestion[questionId]
    ) {
      return null;
    }

    return this.aiFeedback.byQuestion[questionId] as any;
  }
}
