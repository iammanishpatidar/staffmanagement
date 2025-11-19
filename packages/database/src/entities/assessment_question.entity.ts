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

/**
 * Assessment question type enum
 * Defines the format/type of the question
 */
export enum AssessmentQuestionType {
  MCQ_SINGLE = 'mcq_single',
  MCQ_MULTIPLE = 'mcq_multiple',
  SHORT_ANSWER = 'short_answer',
  LONG_ANSWER = 'long_answer',
  CODE = 'code',
  AI_INTERVIEW = 'ai_interview',
}

/**
 * Assessment question difficulty enum
 * Defines the complexity level of the question
 */
export enum AssessmentQuestionDifficulty {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard',
}

/**
 * MCQ question data interface
 * Structure for MCQ question data in question_data JSONB field
 */
export interface MCQQuestionData {
  options?: Array<{
    id: string;
    text: string;
    isCorrect?: boolean;
    explanation?: string;
  }>;
  correctAnswers?: string[]; // Array of option IDs for correct answers
  explanation?: string;
  allowPartialCredit?: boolean;
  [key: string]: any;
}

/**
 * Code question data interface
 * Structure for code question data in question_data JSONB field
 */
export interface CodeQuestionData {
  language?: string;
  starterCode?: string;
  testCases?: Array<{
    input: string;
    expectedOutput: string;
    isHidden?: boolean;
  }>;
  solution?: string;
  [key: string]: any;
}

/**
 * AI Interview question data interface
 * Structure for AI interview question data in question_data JSONB field
 */
export interface AIInterviewQuestionData {
  prompt?: string;
  evaluationCriteria?: string[];
  expectedDuration?: number;
  [key: string]: any;
}

/**
 * Question data union type
 * Represents all possible question data structures
 */
export type QuestionData =
  | MCQQuestionData
  | CodeQuestionData
  | AIInterviewQuestionData
  | Record<string, any>;

/**
 * Assessment question metadata interface
 * Defines the structure of the metadata JSONB field
 */
export interface AssessmentQuestionMetadata {
  tags?: string[];
  source?: string;
  version?: string;
  aiGenerated?: boolean;
  [key: string]: any;
}

/**
 * Assessment Question Entity
 * Represents a single question within an assessment
 *
 * @class AssessmentQuestion
 * @implements {Entity}
 */
@Entity('assessment_questions')
@Index('idx_assessment_questions_assessment_id', ['assessmentId'])
@Index('idx_assessment_questions_type', ['questionType'])
@Index('idx_assessment_questions_difficulty', ['difficulty'])
@Index('idx_assessment_questions_required', ['isRequired'])
@Index('idx_assessment_questions_created_at', ['createdAt'])
@Index('idx_assessment_questions_order', ['order'])
@Index(
  'uniq_assessment_questions_assessment_order',
  ['assessmentId', 'order'],
  {
    unique: true,
    where: '"order" IS NOT NULL',
  },
)
@Check(
  'chk_assessment_questions_question_text_nonempty',
  'char_length(trim(question_text)) > 0',
)
@Check(
  'chk_assessment_questions_points_nonnegative',
  'points IS NULL OR points >= 0',
)
@Check(
  'chk_assessment_questions_time_limit_positive',
  'time_limit IS NULL OR time_limit > 0',
)
@Check(
  'chk_assessment_questions_order_positive',
  '"order" IS NULL OR "order" > 0',
)
export class AssessmentQuestion {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'assessment_id', type: 'uuid', nullable: false })
  assessmentId!: string;

  @ManyToOne(() => Assessment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assessment_id', referencedColumnName: 'id' })
  assessment!: Assessment;

  @Column({
    name: 'question_type',
    type: 'enum',
    enum: AssessmentQuestionType,
    nullable: false,
  })
  questionType!: AssessmentQuestionType;

  @Column({ name: 'question_text', type: 'text', nullable: false })
  questionText!: string;

  @Column({
    name: 'question_data',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  questionData?: QuestionData | null;

  @Column({
    name: 'points',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  points?: number | null;

  @Column({
    name: 'difficulty',
    type: 'enum',
    enum: AssessmentQuestionDifficulty,
    nullable: false,
    default: AssessmentQuestionDifficulty.MEDIUM,
  })
  difficulty!: AssessmentQuestionDifficulty;

  @Column({ name: 'order', type: 'integer', nullable: true })
  order?: number | null;

  @Column({ name: 'time_limit', type: 'integer', nullable: true })
  timeLimit?: number | null;

  @Column({ name: 'skill_tags', type: 'text', array: true, nullable: true })
  skillTags?: string[] | null;

  @Column({
    name: 'is_required',
    type: 'boolean',
    nullable: false,
    default: false,
  })
  isRequired!: boolean;

  @Column({
    name: 'metadata',
    type: 'jsonb',
    nullable: true,
    default: () => "'{}'",
  })
  metadata?: AssessmentQuestionMetadata | null;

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
    // Normalize question text
    if (typeof this.questionText === 'string') {
      this.questionText = this.questionText.trim();
    }

    // Normalize skill tags - trim, lowercase, remove blanks, dedupe
    if (Array.isArray(this.skillTags)) {
      const cleaned = this.skillTags
        .map((tag) => (typeof tag === 'string' ? tag.trim().toLowerCase() : ''))
        .filter((tag) => tag !== '');
      this.skillTags = cleaned.length > 0 ? Array.from(new Set(cleaned)) : null;
    }

    // Ensure questionData is an object
    if (this.questionData === null || this.questionData === undefined) {
      this.questionData = {};
    }

    // Ensure metadata is an object
    if (this.metadata === null || this.metadata === undefined) {
      this.metadata = {};
    }
  }

  /**
   * Check if question is MCQ type (single or multiple choice)
   */
  isMCQ(): boolean {
    return (
      this.questionType === AssessmentQuestionType.MCQ_SINGLE ||
      this.questionType === AssessmentQuestionType.MCQ_MULTIPLE
    );
  }

  /**
   * Check if question is single choice MCQ
   */
  isSingleChoiceMCQ(): boolean {
    return this.questionType === AssessmentQuestionType.MCQ_SINGLE;
  }

  /**
   * Check if question is multiple choice MCQ
   */
  isMultipleChoiceMCQ(): boolean {
    return this.questionType === AssessmentQuestionType.MCQ_MULTIPLE;
  }

  /**
   * Check if question is text-based (short or long answer)
   */
  isTextBased(): boolean {
    return (
      this.questionType === AssessmentQuestionType.SHORT_ANSWER ||
      this.questionType === AssessmentQuestionType.LONG_ANSWER
    );
  }

  /**
   * Check if question is code-based
   */
  isCodeBased(): boolean {
    return this.questionType === AssessmentQuestionType.CODE;
  }

  /**
   * Check if question is AI interview type
   */
  isAIInterview(): boolean {
    return this.questionType === AssessmentQuestionType.AI_INTERVIEW;
  }

  /**
   * Check if question has time limit
   */
  hasTimeLimit(): boolean {
    return (
      this.timeLimit !== null &&
      this.timeLimit !== undefined &&
      this.timeLimit > 0
    );
  }

  /**
   * Get time limit in milliseconds
   */
  getTimeLimitInMilliseconds(): number | null {
    if (!this.hasTimeLimit()) {
      return null;
    }

    return this.timeLimit! * 1000; // Convert seconds to milliseconds
  }

  /**
   * Get formatted time limit string
   */
  getFormattedTimeLimit(): string | null {
    if (!this.hasTimeLimit()) {
      return null;
    }

    const minutes = Math.floor(this.timeLimit! / 60);
    const seconds = this.timeLimit! % 60;

    if (minutes > 0 && seconds > 0) {
      return `${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Check if question has points assigned
   */
  hasPoints(): boolean {
    return this.points !== null && this.points !== undefined && this.points > 0;
  }

  /**
   * Get points as number (converts decimal to number)
   */
  getPointsAsNumber(): number {
    if (!this.hasPoints()) {
      return 0;
    }

    return typeof this.points === 'number'
      ? this.points
      : parseFloat(String(this.points));
  }

  /**
   * Check if question has skill tags
   */
  hasSkillTags(): boolean {
    return Array.isArray(this.skillTags) && this.skillTags.length > 0;
  }

  /**
   * Get MCQ options from question data
   */
  getMCQOptions(): MCQQuestionData['options'] | null {
    if (!this.isMCQ() || !this.questionData) {
      return null;
    }

    const data = this.questionData as MCQQuestionData;
    return data.options || null;
  }

  /**
   * Get correct answers for MCQ question
   */
  getCorrectAnswers(): string[] | null {
    if (!this.isMCQ() || !this.questionData) {
      return null;
    }

    const data = this.questionData as MCQQuestionData;
    return data.correctAnswers || null;
  }

  /**
   * Get code question data
   */
  getCodeQuestionData(): CodeQuestionData | null {
    if (!this.isCodeBased() || !this.questionData) {
      return null;
    }

    return this.questionData as CodeQuestionData;
  }

  /**
   * Get AI interview question data
   */
  getAIInterviewQuestionData(): AIInterviewQuestionData | null {
    if (!this.isAIInterview() || !this.questionData) {
      return null;
    }

    return this.questionData as AIInterviewQuestionData;
  }

  /**
   * Check if question is easy difficulty
   */
  isEasy(): boolean {
    return this.difficulty === AssessmentQuestionDifficulty.EASY;
  }

  /**
   * Check if question is medium difficulty
   */
  isMedium(): boolean {
    return this.difficulty === AssessmentQuestionDifficulty.MEDIUM;
  }

  /**
   * Check if question is hard difficulty
   */
  isHard(): boolean {
    return this.difficulty === AssessmentQuestionDifficulty.HARD;
  }

  /**
   * Check if question is ordered (has order value)
   */
  isOrdered(): boolean {
    return this.order !== null && this.order !== undefined && this.order > 0;
  }
}
