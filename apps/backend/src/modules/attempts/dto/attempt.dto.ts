import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsNotEmpty,
  IsOptional,
  IsObject,
  IsString,
  MaxLength,
  IsBoolean,
  IsInt,
  Min,
  IsArray,
  ArrayMinSize,
  ValidateNested,
  IsISO8601,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  AssessmentAttemptStatus,
  type AssessmentAttemptMetadata,
} from '@acme/database';
import { QuestionResponseDto } from '../../question/dto/question.dto.js';

/**
 * Attempt Progress DTO
 *
 * Represents the progress of an assessment attempt including
 * answered questions count and completion percentage.
 */
export class AttemptProgressDto {
  @ApiProperty({
    description: 'Total number of questions in the attempt',
    example: 25,
    minimum: 0,
  })
  totalQuestions!: number;

  @ApiProperty({
    description: 'Number of questions answered',
    example: 15,
    minimum: 0,
  })
  answeredQuestions!: number;

  @ApiProperty({
    description: 'Number of questions not yet answered',
    example: 10,
    minimum: 0,
  })
  unansweredQuestions!: number;

  @ApiProperty({
    description: 'Completion percentage (0-100)',
    example: 60.0,
    minimum: 0,
    maximum: 100,
  })
  completionPercentage!: number;
}

/**
 * Time Remaining DTO
 *
 * Represents the time remaining for an assessment attempt.
 */
export class TimeRemainingDto {
  @ApiPropertyOptional({
    description: 'Time remaining in seconds (null if no time limit)',
    example: 1800,
    nullable: true,
    minimum: 0,
  })
  remainingSeconds?: number | null;

  @ApiPropertyOptional({
    description: 'Time remaining in minutes (null if no time limit)',
    example: 30,
    nullable: true,
    minimum: 0,
  })
  remainingMinutes?: number | null;

  @ApiProperty({
    description: 'Whether the time limit has been exceeded',
    example: false,
  })
  isExpired!: boolean;

  @ApiPropertyOptional({
    description: 'Formatted time remaining string (e.g., "30m 15s")',
    example: '30m 15s',
    nullable: true,
  })
  formatted?: string | null;
}

/**
 * Get Attempt Details Response DTO
 *
 * Comprehensive response containing attempt details, questions,
 * progress, time remaining, and submitted answers.
 */
export class GetAttemptDetailsResponseDto {
  @ApiProperty({
    description: 'Attempt unique identifier',
    example: '750e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  attemptId!: string;

  @ApiProperty({
    description: 'Assessment unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  assessmentId!: string;

  @ApiProperty({
    description: 'Assessment title',
    example: 'JavaScript Fundamentals Assessment',
  })
  assessmentTitle!: string;

  @ApiProperty({
    description: 'User ID who started this attempt',
    example: '123e4567-e89b-12d3-a456-426614174000',
    format: 'uuid',
  })
  userId!: string;

  @ApiProperty({
    description: 'Attempt number (1-based)',
    example: 1,
    minimum: 1,
  })
  attemptNumber!: number;

  @ApiProperty({
    description: 'Current status of the attempt',
    enum: AssessmentAttemptStatus,
    example: AssessmentAttemptStatus.IN_PROGRESS,
    enumName: 'AssessmentAttemptStatus',
  })
  status!: AssessmentAttemptStatus;

  @ApiProperty({
    description: 'Timestamp when the attempt was started',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  startedAt!: Date;

  @ApiPropertyOptional({
    description:
      'Timestamp when the attempt was submitted (null if not submitted)',
    example: '2024-01-15T11:30:00.000Z',
    format: 'date-time',
    nullable: true,
  })
  submittedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Time spent in seconds (null if not calculated)',
    example: 3600,
    nullable: true,
    minimum: 0,
  })
  timeSpentSeconds?: number | null;

  @ApiPropertyOptional({
    description: 'Duration limit in minutes (null for unlimited)',
    example: 60,
    nullable: true,
  })
  durationMinutes?: number | null;

  @ApiProperty({
    description: 'Time remaining information',
    type: TimeRemainingDto,
  })
  timeRemaining!: TimeRemainingDto;

  @ApiProperty({
    description: 'Progress information',
    type: AttemptProgressDto,
  })
  progress!: AttemptProgressDto;

  @ApiProperty({
    description:
      'Array of questions for this attempt (in the order they were presented)',
    type: [QuestionResponseDto],
  })
  questions!: QuestionResponseDto[];

  @ApiProperty({
    description: 'Number of questions in this attempt',
    example: 25,
    minimum: 0,
  })
  questionCount!: number;

  @ApiProperty({
    description: 'Submitted answers (questionId -> answer data)',
    type: Object,
    example: {
      '850e8400-e29b-41d4-a716-446655440000': {
        selectedOptions: ['opt-1'],
        textAnswer: null,
      },
    },
  })
  answers!: Record<string, any>;

  @ApiProperty({
    description: 'Whether questions were randomized for this attempt',
    example: true,
  })
  questionsRandomized!: boolean;

  @ApiProperty({
    description: 'Whether options were randomized for MCQ questions',
    example: false,
  })
  optionsRandomized!: boolean;

  @ApiPropertyOptional({
    description: 'Score achieved (null if not graded yet)',
    example: 85.5,
    nullable: true,
    minimum: 0,
    maximum: 100,
  })
  score?: number | null;

  @ApiProperty({
    description: 'Whether the attempt passed (based on passing score)',
    example: true,
  })
  isPassed!: boolean;

  @ApiPropertyOptional({
    description: 'Additional metadata stored with the attempt',
    type: Object,
    nullable: true,
  })
  metadata?: AssessmentAttemptMetadata | null;
}

/**
 * Get Single Question for Attempt Response DTO
 *
 * Response containing a single question from an attempt with
 * its submitted answer (if any) and attempt context.
 */
export class GetAttemptQuestionResponseDto {
  @ApiProperty({
    description: 'Question unique identifier',
    example: '850e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  questionId!: string;

  @ApiProperty({
    description: 'Attempt unique identifier',
    example: '750e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  attemptId!: string;

  @ApiProperty({
    description: 'Assessment unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  assessmentId!: string;

  @ApiProperty({
    description: 'Question details',
    type: QuestionResponseDto,
  })
  question!: QuestionResponseDto;

  @ApiPropertyOptional({
    description: 'Submitted answer for this question (if any)',
    type: Object,
    nullable: true,
    example: {
      selectedOptions: ['opt-1'],
      textAnswer: null,
    },
  })
  answer?: any | null;

  @ApiProperty({
    description: 'Whether this question has been answered',
    example: true,
  })
  isAnswered!: boolean;

  @ApiProperty({
    description: 'Question position in the attempt (1-based)',
    example: 5,
    minimum: 1,
  })
  position!: number;

  @ApiProperty({
    description: 'Total number of questions in the attempt',
    example: 25,
    minimum: 0,
  })
  totalQuestions!: number;

  @ApiProperty({
    description: 'Current attempt status',
    enum: AssessmentAttemptStatus,
    example: AssessmentAttemptStatus.IN_PROGRESS,
    enumName: 'AssessmentAttemptStatus',
  })
  attemptStatus!: AssessmentAttemptStatus;
}

/**
 * Submit Answer Request DTO
 *
 * Request payload for submitting or updating an answer for a question.
 * Supports draft answers for auto-save functionality.
 */
export class SubmitAnswerRequestDto {
  @ApiProperty({
    description: 'Question UUID to submit answer for',
    example: '850e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsUUID('4', { message: 'questionId must be a valid UUID v4' })
  @IsNotEmpty({ message: 'questionId is required' })
  questionId!: string;

  @ApiPropertyOptional({
    description: 'Answer data - format depends on question type',
    type: Object,
    example: {
      selectedOptions: ['opt-1', 'opt-2'],
    },
  })
  @IsOptional()
  @IsObject({ message: 'answerData must be an object' })
  answerData?: any;

  @ApiPropertyOptional({
    description: 'Text answer (for short_answer, long_answer questions)',
    example: 'JavaScript is a programming language',
    maxLength: 50000,
  })
  @IsOptional()
  @IsString({ message: 'answerText must be a string' })
  @MaxLength(50000, {
    message: 'answerText must not exceed 50000 characters',
  })
  answerText?: string;

  @ApiPropertyOptional({
    description: 'Time spent on this question in seconds',
    example: 120,
    minimum: 0,
  })
  @IsOptional()
  @IsInt({ message: 'timeSpent must be an integer' })
  @Min(0, { message: 'timeSpent must be non-negative' })
  timeSpent?: number;

  @ApiPropertyOptional({
    description: 'Whether this is a draft answer (for auto-save)',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isDraft must be a boolean' })
  @Type(() => Boolean)
  isDraft?: boolean;
}

/**
 * Submit Answer Response DTO
 *
 * Response confirming that the answer was saved successfully.
 */
export class SubmitAnswerResponseDto {
  @ApiProperty({
    description: 'Attempt unique identifier',
    example: '750e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  attemptId!: string;

  @ApiProperty({
    description: 'Question unique identifier',
    example: '850e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  questionId!: string;

  @ApiProperty({
    description: 'Whether the answer was saved as draft',
    example: false,
  })
  isDraft!: boolean;

  @ApiProperty({
    description: 'Timestamp when the answer was saved',
    example: '2024-01-15T10:35:00.000Z',
    format: 'date-time',
  })
  savedAt!: Date;

  @ApiProperty({
    description: 'Time spent on this question in seconds',
    example: 120,
    nullable: true,
  })
  timeSpent?: number | null;

  @ApiProperty({
    description: 'Whether this question has been answered',
    example: true,
  })
  isAnswered!: boolean;
}

/**
 * Submit Attempt Response DTO
 *
 * Response returned after successfully submitting an assessment attempt.
 * Includes submission confirmation, calculated score, and evaluation status.
 */
export class SubmitAttemptResponseDto {
  @ApiProperty({
    description: 'Attempt unique identifier',
    example: '750e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  attemptId!: string;

  @ApiProperty({
    description: 'Assessment unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  assessmentId!: string;

  @ApiProperty({
    description: 'Attempt status after submission',
    enum: AssessmentAttemptStatus,
    example: AssessmentAttemptStatus.SUBMITTED,
    enumName: 'AssessmentAttemptStatus',
  })
  status!: AssessmentAttemptStatus;

  @ApiProperty({
    description: 'Timestamp when the attempt was submitted',
    example: '2024-01-15T11:30:00.000Z',
    format: 'date-time',
  })
  submittedAt!: Date;

  @ApiProperty({
    description: 'Total time spent in seconds',
    example: 3600,
    minimum: 0,
  })
  timeSpentSeconds!: number;

  @ApiPropertyOptional({
    description: 'Calculated score (0-100) - null if not yet graded',
    example: 85.5,
    nullable: true,
    minimum: 0,
    maximum: 100,
  })
  score?: number | null;

  @ApiProperty({
    description: 'Whether the attempt passed (based on passing score)',
    example: true,
  })
  isPassed!: boolean;

  @ApiProperty({
    description: 'Number of questions answered',
    example: 25,
    minimum: 0,
  })
  answeredQuestions!: number;

  @ApiProperty({
    description: 'Total number of questions',
    example: 25,
    minimum: 0,
  })
  totalQuestions!: number;

  @ApiPropertyOptional({
    description:
      'Evaluation status (auto_graded, ai_evaluating, pending_manual, evaluated)',
    example: 'auto_graded',
    nullable: true,
  })
  evaluationStatus?: string | null;

  @ApiProperty({
    description: 'Whether AI evaluation was triggered',
    example: false,
  })
  aiEvaluationTriggered!: boolean;

  @ApiProperty({
    description: 'Message confirming submission',
    example:
      'Assessment submitted successfully. Your score will be available shortly.',
  })
  message!: string;
}

/**
 * Auto-Save Answer DTO
 */
export class AutoSaveAnswerDto {
  @ApiProperty({
    description: 'Question UUID to auto-save answer for',
    example: '850e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsUUID('4', { message: 'questionId must be a valid UUID v4' })
  @IsNotEmpty({ message: 'questionId is required' })
  questionId!: string;

  @ApiPropertyOptional({
    description: 'Answer data - format depends on question type',
    type: Object,
    example: { selectedOptions: ['opt-1', 'opt-2'] },
  })
  @IsOptional()
  @IsObject({ message: 'answerData must be an object' })
  answerData?: any;

  @ApiPropertyOptional({
    description: 'Text answer (for short_answer, long_answer questions)',
    example: 'JavaScript is a programming language',
    maxLength: 50000,
  })
  @IsOptional()
  @IsString({ message: 'answerText must be a string' })
  @MaxLength(50000, {
    message: 'answerText must not exceed 50000 characters',
  })
  answerText?: string;

  @ApiPropertyOptional({
    description: 'Time spent on this question in seconds',
    example: 45,
    minimum: 0,
  })
  @IsOptional()
  @IsInt({ message: 'timeSpent must be an integer' })
  @Min(0, { message: 'timeSpent must be non-negative' })
  timeSpent?: number;
}

/**
 * Auto-Save Request DTO
 */
export class AutoSaveAttemptRequestDto {
  @ApiProperty({
    description: 'Answers to auto-save (batched per poll)',
    type: [AutoSaveAnswerDto],
    minItems: 1,
  })
  @IsArray({ message: 'answers must be an array' })
  @ArrayMinSize(1, { message: 'At least one answer is required' })
  @ValidateNested({ each: true })
  @Type(() => AutoSaveAnswerDto)
  answers!: AutoSaveAnswerDto[];

  @ApiPropertyOptional({
    description: 'Total time spent on attempt in seconds (client-side)',
    example: 900,
    minimum: 0,
  })
  @IsOptional()
  @IsInt({ message: 'timeSpentSeconds must be an integer' })
  @Min(0, { message: 'timeSpentSeconds must be non-negative' })
  timeSpentSeconds?: number;

  @ApiPropertyOptional({
    description: 'Last active timestamp from client',
    example: '2024-01-15T10:45:30.000Z',
    format: 'date-time',
  })
  @IsOptional()
  @IsISO8601({}, { message: 'lastActiveAt must be a valid ISO date string' })
  lastActiveAt?: string;
}

/**
 * Auto-Save Response DTO
 */
export class AutoSaveAttemptResponseDto {
  @ApiProperty({
    description: 'Attempt unique identifier',
    example: '750e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  attemptId!: string;

  @ApiProperty({
    description: 'Assessment unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  assessmentId!: string;

  @ApiProperty({
    description: 'Attempt status',
    enum: AssessmentAttemptStatus,
    example: AssessmentAttemptStatus.IN_PROGRESS,
    enumName: 'AssessmentAttemptStatus',
  })
  status!: AssessmentAttemptStatus;

  @ApiProperty({
    description: 'Number of answers auto-saved in this request',
    example: 3,
    minimum: 0,
  })
  savedAnswers!: number;

  @ApiProperty({
    description: 'Timestamp when the auto-save was completed',
    example: '2024-01-15T10:45:30.000Z',
    format: 'date-time',
  })
  lastSavedAt!: Date;

  @ApiProperty({
    description: 'Indicates auto-saved entries are drafts',
    example: true,
  })
  isDraft!: boolean;
}

/**
 * Attempt Time Remaining Response DTO
 *
 * Response for time remaining requests on timed assessments.
 */
export class GetAttemptTimeRemainingResponseDto {
  @ApiProperty({
    description: 'Attempt unique identifier',
    example: '750e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  attemptId!: string;

  @ApiProperty({
    description: 'Assessment unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  assessmentId!: string;

  @ApiProperty({
    description: 'Attempt status',
    enum: AssessmentAttemptStatus,
    example: AssessmentAttemptStatus.IN_PROGRESS,
    enumName: 'AssessmentAttemptStatus',
  })
  status!: AssessmentAttemptStatus;

  @ApiProperty({
    description: 'Timestamp when attempt started',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  startedAt!: Date;

  @ApiPropertyOptional({
    description: 'Timestamp when the attempt expires (null if unlimited)',
    example: '2024-01-15T11:30:00.000Z',
    format: 'date-time',
    nullable: true,
  })
  expiresAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Total time limit in seconds (null if unlimited)',
    example: 3600,
    nullable: true,
    minimum: 0,
  })
  timeLimitSeconds?: number | null;

  @ApiProperty({
    description: 'Remaining time in seconds (0 if expired)',
    example: 900,
    minimum: 0,
  })
  remainingSeconds!: number;

  @ApiProperty({
    description: 'Whether the attempt time has expired',
    example: false,
  })
  isExpired!: boolean;
}

/**
 * Question Grading Result DTO
 *
 * Represents the grading result for a single question.
 */
export class QuestionGradingResultDto {
  @ApiProperty({
    description: 'Question unique identifier',
    example: '850e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  questionId!: string;

  @ApiProperty({
    description: 'Question type',
    example: 'mcq_single',
  })
  questionType!: string;

  @ApiProperty({
    description: 'Points earned for this question',
    example: 10.0,
    minimum: 0,
  })
  pointsEarned!: number;

  @ApiProperty({
    description: 'Maximum points possible for this question',
    example: 10.0,
    minimum: 0,
  })
  maxPoints!: number;

  @ApiProperty({
    description: 'Whether the question was graded successfully',
    example: true,
  })
  isGraded!: boolean;

  @ApiPropertyOptional({
    description: 'Grading details (test results for code questions, etc.)',
    type: Object,
    nullable: true,
  })
  gradingDetails?: any | null;

  @ApiPropertyOptional({
    description: 'Error message if grading failed',
    example: null,
    nullable: true,
  })
  error?: string | null;
}

/**
 * Auto-Grade Attempt Response DTO
 *
 * Response containing auto-grading results for an attempt.
 */
export class AutoGradeAttemptResponseDto {
  @ApiProperty({
    description: 'Attempt unique identifier',
    example: '750e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  attemptId!: string;

  @ApiProperty({
    description: 'Assessment unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  assessmentId!: string;

  @ApiProperty({
    description: 'Total score achieved (0-100)',
    example: 85.5,
    minimum: 0,
    maximum: 100,
  })
  totalScore!: number;

  @ApiProperty({
    description: 'Total points earned',
    example: 85.5,
    minimum: 0,
  })
  totalPointsEarned!: number;

  @ApiProperty({
    description: 'Total maximum points possible',
    example: 100.0,
    minimum: 0,
  })
  totalMaxPoints!: number;

  @ApiProperty({
    description: 'Whether the attempt passed (based on passing score)',
    example: true,
  })
  isPassed!: boolean;

  @ApiProperty({
    description: 'Number of questions graded',
    example: 25,
    minimum: 0,
  })
  questionsGraded!: number;

  @ApiProperty({
    description: 'Total number of questions in the attempt',
    example: 25,
    minimum: 0,
  })
  totalQuestions!: number;

  @ApiProperty({
    description: 'Per-question grading results',
    type: [QuestionGradingResultDto],
  })
  questionResults!: QuestionGradingResultDto[];

  @ApiProperty({
    description: 'Number of MCQ questions graded',
    example: 20,
    minimum: 0,
  })
  mcqGraded!: number;

  @ApiProperty({
    description: 'Number of code questions graded',
    example: 5,
    minimum: 0,
  })
  codeGraded!: number;

  @ApiProperty({
    description: 'Timestamp when grading was completed',
    example: '2024-01-15T11:30:00.000Z',
    format: 'date-time',
  })
  gradedAt!: Date;
}
