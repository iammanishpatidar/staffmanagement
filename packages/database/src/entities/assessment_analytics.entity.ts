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
import { AssessmentAttempt } from './assessment_attempt.entity.js';

/**
 * Placement readiness enum
 * Defines the readiness level for placement
 */
export enum PlacementReadiness {
  NOT_READY = 'not_ready',
  READY = 'ready',
  HIGHLY_READY = 'highly_ready',
}

/**
 * Skill breakdown structure
 * Maps skill tags to their performance metrics
 */
export interface SkillBreakdown {
  [skillTag: string]: {
    score?: number;
    questions?: number;
    percentage?: number;
    correct?: number;
    total?: number;
    [key: string]: any;
  };
}

/**
 * Improvement trend structure
 * Tracks performance trends across attempts
 */
export interface ImprovementTrend {
  attempts?: number[];
  scores?: number[];
  percentages?: number[];
  trend?: 'improving' | 'declining' | 'stable' | 'fluctuating';
  averageImprovement?: number;
  lastImprovement?: number;
  [key: string]: any;
}

/**
 * Assessment analytics metadata interface
 * Defines the structure of the metadata JSONB field
 */
export interface AssessmentAnalyticsMetadata {
  analysisVersion?: string;
  analysisMethod?: string;
  lastAnalysisSource?: string;
  [key: string]: any;
}

/**
 * Assessment Analytics Entity
 * Represents pre-aggregated analytics for a user's performance on an assessment
 *
 * @class AssessmentAnalytics
 * @implements {Entity}
 */
@Entity('assessment_analytics')
@Index('idx_assessment_analytics_assessment_id', ['assessmentId'])
@Index('idx_assessment_analytics_user_id', ['userId'])
@Index('idx_assessment_analytics_attempt_id', ['attemptId'])
@Index('idx_assessment_analytics_readiness', ['placementReadiness'])
@Index('idx_assessment_analytics_score', ['score'])
@Index('idx_assessment_analytics_last_analyzed', ['lastAnalyzedAt'])
@Index('idx_assessment_analytics_created_at', ['createdAt'])
@Index(
  'uniq_assessment_analytics_assessment_user',
  ['assessmentId', 'userId'],
  { unique: true },
)
@Check(
  'chk_assessment_analytics_total_attempts_nonnegative',
  'total_attempts >= 0',
)
@Check(
  'chk_assessment_analytics_best_score_range',
  'best_score IS NULL OR (best_score >= 0 AND best_score <= 100)',
)
@Check(
  'chk_assessment_analytics_average_score_range',
  'average_score IS NULL OR (average_score >= 0 AND average_score <= 100)',
)
@Check(
  'chk_assessment_analytics_domain_score_range',
  'domain_score IS NULL OR (domain_score >= 0 AND domain_score <= 100)',
)
@Check(
  'chk_assessment_analytics_category_score_range',
  'category_score IS NULL OR (category_score >= 0 AND category_score <= 100)',
)
@Check(
  'chk_assessment_analytics_score_range',
  'score IS NULL OR (score >= 0 AND score <= 100)',
)
export class AssessmentAnalytics {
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

  @Column({ name: 'attempt_id', type: 'uuid', nullable: true })
  attemptId?: string | null;

  @ManyToOne(() => AssessmentAttempt, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'attempt_id', referencedColumnName: 'id' })
  attempt?: AssessmentAttempt | null;

  @Column({
    name: 'total_attempts',
    type: 'integer',
    nullable: false,
    default: 0,
  })
  totalAttempts!: number;

  @Column({
    name: 'best_score',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  bestScore?: number | null;

  @Column({
    name: 'average_score',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  averageScore?: number | null;

  @Column({
    name: 'skill_breakdown',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  skillBreakdown?: SkillBreakdown | null;

  @Column({
    name: 'domain_score',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  domainScore?: number | null;

  @Column({
    name: 'category_score',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  categoryScore?: number | null;

  @Column({
    name: 'improvement_trend',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  improvementTrend?: ImprovementTrend | null;

  @Column({ name: 'strengths', type: 'text', array: true, nullable: true })
  strengths?: string[] | null;

  @Column({ name: 'weaknesses', type: 'text', array: true, nullable: true })
  weaknesses?: string[] | null;

  @Column({
    name: 'recommendations',
    type: 'text',
    array: true,
    nullable: true,
  })
  recommendations?: string[] | null;

  @Column({
    name: 'placement_readiness',
    type: 'enum',
    enum: PlacementReadiness,
    nullable: true,
  })
  placementReadiness?: PlacementReadiness | null;

  @Column({
    name: 'score',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  score?: number | null;

  @Column({
    name: 'last_analyzed_at',
    type: 'timestamptz',
    nullable: true,
  })
  lastAnalyzedAt?: Date | null;

  @Column({
    name: 'metadata',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  metadata?: AssessmentAnalyticsMetadata | null;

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
    // Normalize strengths array - trim, remove blanks, dedupe
    if (Array.isArray(this.strengths)) {
      const cleaned = this.strengths
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item !== '');
      this.strengths = cleaned.length > 0 ? Array.from(new Set(cleaned)) : null;
    }

    // Normalize weaknesses array - trim, remove blanks, dedupe
    if (Array.isArray(this.weaknesses)) {
      const cleaned = this.weaknesses
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item !== '');
      this.weaknesses =
        cleaned.length > 0 ? Array.from(new Set(cleaned)) : null;
    }

    // Normalize recommendations array - trim, remove blanks, dedupe
    if (Array.isArray(this.recommendations)) {
      const cleaned = this.recommendations
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item !== '');
      this.recommendations =
        cleaned.length > 0 ? Array.from(new Set(cleaned)) : null;
    }

    // Ensure skillBreakdown is an object
    if (this.skillBreakdown === null || this.skillBreakdown === undefined) {
      this.skillBreakdown = {};
    }

    // Ensure improvementTrend is an object
    if (this.improvementTrend === null || this.improvementTrend === undefined) {
      this.improvementTrend = {};
    }

    // Ensure metadata is an object
    if (this.metadata === null || this.metadata === undefined) {
      this.metadata = {};
    }
  }

  /**
   * Check if analytics has been analyzed
   */
  hasBeenAnalyzed(): boolean {
    return this.lastAnalyzedAt !== null && this.lastAnalyzedAt !== undefined;
  }

  /**
   * Check if analytics has attempts
   */
  hasAttempts(): boolean {
    return this.totalAttempts > 0;
  }

  /**
   * Check if analytics has a best score
   */
  hasBestScore(): boolean {
    return (
      this.bestScore !== null &&
      this.bestScore !== undefined &&
      this.bestScore >= 0
    );
  }

  /**
   * Get best score as number (converts decimal to number)
   */
  getBestScoreAsNumber(): number {
    if (!this.hasBestScore()) {
      return 0;
    }

    return typeof this.bestScore === 'number'
      ? this.bestScore
      : parseFloat(String(this.bestScore));
  }

  /**
   * Check if analytics has an average score
   */
  hasAverageScore(): boolean {
    return (
      this.averageScore !== null &&
      this.averageScore !== undefined &&
      this.averageScore >= 0
    );
  }

  /**
   * Get average score as number (converts decimal to number)
   */
  getAverageScoreAsNumber(): number {
    if (!this.hasAverageScore()) {
      return 0;
    }

    return typeof this.averageScore === 'number'
      ? this.averageScore
      : parseFloat(String(this.averageScore));
  }

  /**
   * Check if analytics has a score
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
   * Check if analytics has domain score
   */
  hasDomainScore(): boolean {
    return (
      this.domainScore !== null &&
      this.domainScore !== undefined &&
      this.domainScore >= 0
    );
  }

  /**
   * Get domain score as number (converts decimal to number)
   */
  getDomainScoreAsNumber(): number {
    if (!this.hasDomainScore()) {
      return 0;
    }

    return typeof this.domainScore === 'number'
      ? this.domainScore
      : parseFloat(String(this.domainScore));
  }

  /**
   * Check if analytics has category score
   */
  hasCategoryScore(): boolean {
    return (
      this.categoryScore !== null &&
      this.categoryScore !== undefined &&
      this.categoryScore >= 0
    );
  }

  /**
   * Get category score as number (converts decimal to number)
   */
  getCategoryScoreAsNumber(): number {
    if (!this.hasCategoryScore()) {
      return 0;
    }

    return typeof this.categoryScore === 'number'
      ? this.categoryScore
      : parseFloat(String(this.categoryScore));
  }

  /**
   * Check if analytics has skill breakdown
   */
  hasSkillBreakdown(): boolean {
    return (
      this.skillBreakdown !== null &&
      this.skillBreakdown !== undefined &&
      Object.keys(this.skillBreakdown).length > 0
    );
  }

  /**
   * Get skill breakdown for a specific skill tag
   */
  getSkillBreakdown(skillTag: string): SkillBreakdown[string] | null {
    if (!this.hasSkillBreakdown() || !this.skillBreakdown![skillTag]) {
      return null;
    }

    return this.skillBreakdown![skillTag];
  }

  /**
   * Set skill breakdown for a specific skill tag
   */
  setSkillBreakdown(skillTag: string, breakdown: SkillBreakdown[string]): void {
    if (!this.skillBreakdown) {
      this.skillBreakdown = {};
    }

    this.skillBreakdown[skillTag] = breakdown;
  }

  /**
   * Check if analytics has improvement trend
   */
  hasImprovementTrend(): boolean {
    return (
      this.improvementTrend !== null &&
      this.improvementTrend !== undefined &&
      Object.keys(this.improvementTrend).length > 0
    );
  }

  /**
   * Get improvement trend direction
   */
  getTrendDirection():
    | 'improving'
    | 'declining'
    | 'stable'
    | 'fluctuating'
    | null {
    if (!this.hasImprovementTrend() || !this.improvementTrend!.trend) {
      return null;
    }

    return this.improvementTrend!.trend;
  }

  /**
   * Check if trend is improving
   */
  isTrendImproving(): boolean {
    return this.getTrendDirection() === 'improving';
  }

  /**
   * Check if trend is declining
   */
  isTrendDeclining(): boolean {
    return this.getTrendDirection() === 'declining';
  }

  /**
   * Check if trend is stable
   */
  isTrendStable(): boolean {
    return this.getTrendDirection() === 'stable';
  }

  /**
   * Check if analytics has strengths
   */
  hasStrengths(): boolean {
    return Array.isArray(this.strengths) && this.strengths.length > 0;
  }

  /**
   * Check if analytics has weaknesses
   */
  hasWeaknesses(): boolean {
    return Array.isArray(this.weaknesses) && this.weaknesses.length > 0;
  }

  /**
   * Check if analytics has recommendations
   */
  hasRecommendations(): boolean {
    return (
      Array.isArray(this.recommendations) && this.recommendations.length > 0
    );
  }

  /**
   * Check if analytics has placement readiness
   */
  hasPlacementReadiness(): boolean {
    return (
      this.placementReadiness !== null && this.placementReadiness !== undefined
    );
  }

  /**
   * Check if placement readiness is not ready
   */
  isNotReady(): boolean {
    return this.placementReadiness === PlacementReadiness.NOT_READY;
  }

  /**
   * Check if placement readiness is ready
   */
  isReady(): boolean {
    return this.placementReadiness === PlacementReadiness.READY;
  }

  /**
   * Check if placement readiness is highly ready
   */
  isHighlyReady(): boolean {
    return this.placementReadiness === PlacementReadiness.HIGHLY_READY;
  }

  /**
   * Mark analytics as analyzed
   */
  markAsAnalyzed(at?: Date): void {
    this.lastAnalyzedAt = at || new Date();
  }

  /**
   * Update best score if new score is better
   */
  updateBestScore(newScore: number): boolean {
    const scoreNum = Math.max(0, Math.min(100, newScore));

    if (!this.hasBestScore() || scoreNum > this.getBestScoreAsNumber()) {
      this.bestScore = scoreNum;
      return true;
    }

    return false;
  }

  /**
   * Update average score
   */
  updateAverageScore(newAverage: number): void {
    this.averageScore = Math.max(0, Math.min(100, newAverage));
  }

  /**
   * Increment total attempts
   */
  incrementAttempts(): void {
    this.totalAttempts = Math.max(0, this.totalAttempts + 1);
  }

  /**
   * Set placement readiness based on score
   */
  setPlacementReadinessFromScore(
    score: number,
    thresholds?: { ready?: number; highlyReady?: number },
  ): void {
    const readyThreshold = thresholds?.ready ?? 70;
    const highlyReadyThreshold = thresholds?.highlyReady ?? 85;

    if (score >= highlyReadyThreshold) {
      this.placementReadiness = PlacementReadiness.HIGHLY_READY;
    } else if (score >= readyThreshold) {
      this.placementReadiness = PlacementReadiness.READY;
    } else {
      this.placementReadiness = PlacementReadiness.NOT_READY;
    }
  }
}
