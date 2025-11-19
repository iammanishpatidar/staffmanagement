import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsString,
  MaxLength,
  MinLength,
  IsInt,
  Min,
  Max,
  IsNumber,
  IsBoolean,
  IsObject,
  IsArray,
  ArrayMinSize,
  ArrayNotEmpty,
  ValidateNested,
  IsDateString,
  Matches,
  ValidateIf,
  // IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  AssessmentCategory,
  AssessmentType,
  AssessmentCreationMethod,
  AssessmentDifficultyLevel,
  type AssessmentSettings,
  type AssessmentAIConfig,
  type AssessmentMetadata,
} from '@acme/database';
import { QuestionResponseDto } from '../../question/dto/question.dto.js';

/**
 * Assessment Settings DTO
 * Validates the structure of assessment settings
 */
export class AssessmentSettingsDto implements AssessmentSettings {
  @ApiPropertyOptional({
    description: 'Allow students to review their answers after submission',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'allowReview must be a boolean' })
  allowReview?: boolean;

  @ApiPropertyOptional({
    description: 'Show results immediately after submission',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'showResults must be a boolean' })
  showResults?: boolean;

  @ApiPropertyOptional({
    description: 'Randomize question order for each attempt',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'randomizeQuestions must be a boolean' })
  randomizeQuestions?: boolean;

  @ApiPropertyOptional({
    description: 'Randomize option order for MCQ questions',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'randomizeOptions must be a boolean' })
  randomizeOptions?: boolean;

  @ApiPropertyOptional({
    description: 'Time limit in minutes (overrides assessment duration)',
    example: 60,
    minimum: 1,
    maximum: 1440, // 24 hours
  })
  @IsOptional()
  @IsInt({ message: 'timeLimit must be an integer' })
  @Min(1, { message: 'timeLimit must be at least 1 minute' })
  @Max(1440, { message: 'timeLimit must not exceed 1440 minutes (24 hours)' })
  timeLimit?: number;

  @ApiPropertyOptional({
    description: 'Allow students to pause the assessment',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'allowPause must be a boolean' })
  allowPause?: boolean;

  @ApiPropertyOptional({
    description: 'Require full screen mode during assessment',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'requireFullScreen must be a boolean' })
  requireFullScreen?: boolean;

  @ApiPropertyOptional({
    description: 'Allow tab switching during assessment',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'allowTabSwitch must be a boolean' })
  allowTabSwitch?: boolean;

  @ApiPropertyOptional({
    description: 'Enable proctoring features',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'proctoringEnabled must be a boolean' })
  proctoringEnabled?: boolean;
}

/**
 * Assessment AI Configuration DTO
 * Validates the structure of AI configuration
 */
export class AssessmentAIConfigDto implements AssessmentAIConfig {
  @ApiPropertyOptional({
    description: 'AI model to use for evaluation',
    example: 'gpt-4',
    default: 'gpt-4',
  })
  @IsOptional()
  @IsString({ message: 'model must be a string' })
  @MaxLength(100, { message: 'model must not exceed 100 characters' })
  model?: string;

  @ApiPropertyOptional({
    description: 'Temperature for AI generation (0-2)',
    example: 0.7,
    minimum: 0,
    maximum: 2,
    default: 0.7,
  })
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'temperature must be a number with max 2 decimal places' },
  )
  @Min(0, { message: 'temperature must be at least 0' })
  @Max(2, { message: 'temperature must not exceed 2' })
  temperature?: number;

  @ApiPropertyOptional({
    description: 'Maximum tokens for AI generation',
    example: 2000,
    minimum: 1,
    maximum: 8000,
  })
  @IsOptional()
  @IsInt({ message: 'maxTokens must be an integer' })
  @Min(1, { message: 'maxTokens must be at least 1' })
  @Max(8000, { message: 'maxTokens must not exceed 8000' })
  maxTokens?: number;

  @ApiPropertyOptional({
    description: 'Prompt template for AI evaluation',
    example: 'Evaluate the following answer: {answer}',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString({ message: 'promptTemplate must be a string' })
  @MaxLength(5000, {
    message: 'promptTemplate must not exceed 5000 characters',
  })
  promptTemplate?: string;

  @ApiPropertyOptional({
    description: 'Evaluation criteria for AI assessment',
    type: [String],
    example: ['accuracy', 'completeness', 'clarity'],
    isArray: true,
  })
  @IsOptional()
  @IsArray({ message: 'evaluationCriteria must be an array' })
  @IsString({
    each: true,
    message: 'Each evaluation criterion must be a string',
  })
  @MaxLength(100, {
    each: true,
    message: 'Each evaluation criterion must not exceed 100 characters',
  })
  evaluationCriteria?: string[];
}

/**
 * Assessment Metadata DTO
 * Validates the structure of assessment metadata
 */
export class AssessmentMetadataDto implements AssessmentMetadata {
  @ApiPropertyOptional({
    description: 'Tags for categorizing the assessment',
    type: [String],
    example: ['technical', 'interview', 'coding'],
    isArray: true,
  })
  @IsOptional()
  @IsArray({ message: 'tags must be an array' })
  @IsString({ each: true, message: 'Each tag must be a string' })
  @MinLength(1, { each: true, message: 'Tags cannot be empty' })
  @MaxLength(50, {
    each: true,
    message: 'Each tag must not exceed 50 characters',
  })
  tags?: string[];

  @ApiPropertyOptional({
    description: 'Version of the assessment',
    example: '1.0.0',
    maxLength: 20,
  })
  @IsOptional()
  @IsString({ message: 'version must be a string' })
  @MaxLength(20, { message: 'version must not exceed 20 characters' })
  @Matches(/^\d+\.\d+\.\d+$/, {
    message: 'version must be in semantic version format (e.g., 1.0.0)',
  })
  version?: string;

  @ApiPropertyOptional({
    description: 'Source of the assessment',
    example: 'manual',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'source must be a string' })
  @MaxLength(100, { message: 'source must not exceed 100 characters' })
  source?: string;
}

/**
 * Create Assessment DTO
 *
 * Comprehensive DTO for creating a new assessment with full validation.
 * All required fields must be provided, optional fields have sensible defaults.
 *
 * @example
 * ```json
 * {
 *   "organizationId": "550e8400-e29b-41d4-a716-446655440000",
 *   "title": "JavaScript Fundamentals Assessment",
 *   "category": "technical",
 *   "assessmentType": "mcq",
 *   "difficultyLevel": "medium",
 *   "durationMinutes": 60,
 *   "passingScore": 70,
 *   "maxAttempts": 3,
 *   "isPublished": false
 * }
 * ```
 */
export class CreateAssessmentDto {
  @ApiProperty({
    description: 'Organization ID that owns this assessment',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsUUID('4', {
    message: 'Invalid organization ID format. Must be a valid UUID.',
  })
  @IsNotEmpty({ message: 'Organization ID is required' })
  organizationId!: string;

  @ApiPropertyOptional({
    description:
      'Domain or subject area (e.g., "JavaScript", "Python", "Data Structures")',
    example: 'JavaScript',
    maxLength: 200,
  })
  @IsOptional()
  @IsString({ message: 'Domain must be a string' })
  @MaxLength(200, { message: 'Domain must not exceed 200 characters' })
  @MinLength(1, { message: 'Domain cannot be empty if provided' })
  domain?: string;

  @ApiProperty({
    description: 'Assessment category',
    enum: AssessmentCategory,
    example: AssessmentCategory.TECHNICAL,
    enumName: 'AssessmentCategory',
  })
  @IsEnum(AssessmentCategory, {
    message: `Category must be one of: ${Object.values(AssessmentCategory).join(', ')}`,
  })
  @IsNotEmpty({ message: 'Category is required' })
  category!: AssessmentCategory;

  @ApiProperty({
    description: 'Assessment title',
    example: 'JavaScript Fundamentals Assessment',
    minLength: 1,
    maxLength: 200,
  })
  @IsString({ message: 'Title must be a string' })
  @IsNotEmpty({ message: 'Title is required' })
  @MinLength(1, { message: 'Title cannot be empty' })
  @MaxLength(200, { message: 'Title must not exceed 200 characters' })
  title!: string;

  @ApiPropertyOptional({
    description: 'Assessment description',
    example:
      'A comprehensive assessment covering JavaScript fundamentals including variables, functions, and objects.',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(5000, { message: 'Description must not exceed 5000 characters' })
  description?: string;

  @ApiPropertyOptional({
    description:
      'URL-friendly identifier (auto-generated from title if not provided). Must be unique within organization.',
    example: 'javascript-fundamentals-assessment',
    minLength: 1,
    maxLength: 200,
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
  })
  @IsOptional()
  @IsString({ message: 'Slug must be a string' })
  @MinLength(1, { message: 'Slug cannot be empty' })
  @MaxLength(200, { message: 'Slug must not exceed 200 characters' })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'Slug must be lowercase alphanumeric with hyphens only (e.g., "my-assessment")',
  })
  slug?: string;

  @ApiPropertyOptional({
    description: 'Instructions for students taking the assessment',
    example:
      'Please read each question carefully. You have 60 minutes to complete this assessment.',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString({ message: 'Instruction must be a string' })
  @MaxLength(5000, { message: 'Instruction must not exceed 5000 characters' })
  instruction?: string;

  @ApiProperty({
    description: 'Type of assessment',
    enum: AssessmentType,
    example: AssessmentType.MCQ,
    enumName: 'AssessmentType',
  })
  @IsEnum(AssessmentType, {
    message: `Assessment type must be one of: ${Object.values(AssessmentType).join(', ')}`,
  })
  @IsNotEmpty({ message: 'Assessment type is required' })
  assessmentType!: AssessmentType;

  @ApiPropertyOptional({
    description: 'Method used to create this assessment',
    enum: AssessmentCreationMethod,
    example: AssessmentCreationMethod.MANUAL,
    enumName: 'AssessmentCreationMethod',
    default: AssessmentCreationMethod.MANUAL,
  })
  @IsOptional()
  @IsEnum(AssessmentCreationMethod, {
    message: `Creation method must be one of: ${Object.values(AssessmentCreationMethod).join(', ')}`,
  })
  creationMethod?: AssessmentCreationMethod;

  @ApiPropertyOptional({
    description: 'Difficulty level of the assessment',
    enum: AssessmentDifficultyLevel,
    example: AssessmentDifficultyLevel.MEDIUM,
    enumName: 'AssessmentDifficultyLevel',
    default: AssessmentDifficultyLevel.MEDIUM,
  })
  @IsOptional()
  @IsEnum(AssessmentDifficultyLevel, {
    message: `Difficulty level must be one of: ${Object.values(AssessmentDifficultyLevel).join(', ')}`,
  })
  difficultyLevel?: AssessmentDifficultyLevel;

  @ApiPropertyOptional({
    description: 'Duration in minutes (null for unlimited)',
    example: 60,
    minimum: 1,
    maximum: 1440, // 24 hours
  })
  @IsOptional()
  @IsInt({ message: 'Duration must be an integer' })
  @Min(1, { message: 'Duration must be at least 1 minute' })
  @Max(1440, { message: 'Duration must not exceed 1440 minutes (24 hours)' })
  @ValidateIf((o) => o.durationMinutes !== null)
  durationMinutes?: number | null;

  @ApiPropertyOptional({
    description: 'Total number of questions (auto-calculated if not provided)',
    example: 20,
    minimum: 0,
  })
  @IsOptional()
  @IsInt({ message: 'Total questions must be an integer' })
  @Min(0, { message: 'Total questions cannot be negative' })
  totalQuestions?: number | null;

  @ApiPropertyOptional({
    description: 'Passing score percentage (0-100)',
    example: 70,
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Passing score must be a number with max 2 decimal places' },
  )
  @Min(0, { message: 'Passing score must be at least 0' })
  @Max(100, { message: 'Passing score must not exceed 100' })
  passingScore?: number | null;

  @ApiPropertyOptional({
    description: 'Maximum number of attempts allowed (null for unlimited)',
    example: 3,
    minimum: 1,
  })
  @IsOptional()
  @IsInt({ message: 'Max attempts must be an integer' })
  @Min(1, { message: 'Max attempts must be at least 1' })
  @ValidateIf((o) => o.maxAttempts !== null)
  maxAttempts?: number | null;

  @ApiPropertyOptional({
    description: 'Whether the assessment is published and visible to students',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isPublished must be a boolean' })
  @Type(() => Boolean)
  isPublished?: boolean;

  @ApiPropertyOptional({
    description: 'Whether the assessment is active',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive must be a boolean' })
  @Type(() => Boolean)
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Scheduled start date and time (ISO 8601 format)',
    example: '2024-12-01T00:00:00.000Z',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Scheduled start date must be a valid ISO 8601 date string' },
  )
  @ValidateIf((o) => o.scheduledStartAt !== null)
  scheduledStartAt?: Date | null;

  @ApiPropertyOptional({
    description:
      'Scheduled end date and time (ISO 8601 format). Must be after scheduledStartAt.',
    example: '2024-12-31T23:59:59.000Z',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Scheduled end date must be a valid ISO 8601 date string' },
  )
  @ValidateIf((o) => o.scheduledEndAt !== null)
  scheduledEndAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Assessment settings (proctoring, randomization, etc.)',
    type: AssessmentSettingsDto,
  })
  @IsOptional()
  @IsObject({ message: 'Settings must be an object' })
  @ValidateNested()
  @Type(() => AssessmentSettingsDto)
  settings?: AssessmentSettingsDto;

  @ApiPropertyOptional({
    description:
      'AI configuration for AI-generated or AI-evaluated assessments',
    type: AssessmentAIConfigDto,
  })
  @IsOptional()
  @IsObject({ message: 'AI config must be an object' })
  @ValidateNested()
  @Type(() => AssessmentAIConfigDto)
  aiConfig?: AssessmentAIConfigDto;

  @ApiPropertyOptional({
    description: 'Additional metadata (tags, version, source, etc.)',
    type: AssessmentMetadataDto,
  })
  @IsOptional()
  @IsObject({ message: 'Metadata must be an object' })
  @ValidateNested()
  @Type(() => AssessmentMetadataDto)
  metadata?: AssessmentMetadataDto;
}

/**
 * Assessment Response DTO
 *
 * Represents the complete assessment data returned by the API.
 * Includes all assessment fields with proper typing.
 */
export class AssessmentResponseDto {
  @ApiProperty({
    description: 'Assessment unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({
    description: 'Organization ID that owns this assessment',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  organizationId!: string;

  @ApiPropertyOptional({
    description: 'Domain or subject area',
    example: 'JavaScript',
    nullable: true,
  })
  domain?: string | null;

  @ApiProperty({
    description: 'Assessment category',
    enum: AssessmentCategory,
    example: AssessmentCategory.TECHNICAL,
    enumName: 'AssessmentCategory',
  })
  category!: AssessmentCategory;

  @ApiProperty({
    description: 'User ID who created this assessment',
    example: '123e4567-e89b-12d3-a456-426614174000',
    format: 'uuid',
  })
  createdBy!: string;

  @ApiProperty({
    description: 'Assessment title',
    example: 'JavaScript Fundamentals Assessment',
  })
  title!: string;

  @ApiPropertyOptional({
    description: 'Assessment description',
    example: 'A comprehensive assessment covering JavaScript fundamentals.',
    nullable: true,
  })
  description?: string | null;

  @ApiProperty({
    description: 'URL-friendly identifier',
    example: 'javascript-fundamentals-assessment',
  })
  slug!: string;

  @ApiPropertyOptional({
    description: 'Instructions for students',
    example: 'Please read each question carefully.',
    nullable: true,
  })
  instruction?: string | null;

  @ApiProperty({
    description: 'Type of assessment',
    enum: AssessmentType,
    example: AssessmentType.MCQ,
    enumName: 'AssessmentType',
  })
  assessmentType!: AssessmentType;

  @ApiProperty({
    description: 'Method used to create this assessment',
    enum: AssessmentCreationMethod,
    example: AssessmentCreationMethod.MANUAL,
    enumName: 'AssessmentCreationMethod',
  })
  creationMethod!: AssessmentCreationMethod;

  @ApiProperty({
    description: 'Difficulty level',
    enum: AssessmentDifficultyLevel,
    example: AssessmentDifficultyLevel.MEDIUM,
    enumName: 'AssessmentDifficultyLevel',
  })
  difficultyLevel!: AssessmentDifficultyLevel;

  @ApiPropertyOptional({
    description: 'Duration in minutes',
    example: 60,
    nullable: true,
  })
  durationMinutes?: number | null;

  @ApiPropertyOptional({
    description: 'Total number of questions',
    example: 20,
    nullable: true,
  })
  totalQuestions?: number | null;

  @ApiPropertyOptional({
    description: 'Passing score percentage',
    example: 70,
    nullable: true,
  })
  passingScore?: number | null;

  @ApiPropertyOptional({
    description: 'Maximum number of attempts',
    example: 3,
    nullable: true,
  })
  maxAttempts?: number | null;

  @ApiProperty({
    description: 'Whether the assessment is published',
    example: false,
  })
  isPublished!: boolean;

  @ApiProperty({
    description: 'Whether the assessment is active',
    example: true,
  })
  isActive!: boolean;

  @ApiPropertyOptional({
    description: 'Scheduled start date and time',
    example: '2024-12-01T00:00:00.000Z',
    format: 'date-time',
    nullable: true,
  })
  scheduledStartAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Scheduled end date and time',
    example: '2024-12-31T23:59:59.000Z',
    format: 'date-time',
    nullable: true,
  })
  scheduledEndAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Assessment settings',
    type: Object,
    nullable: true,
  })
  settings?: AssessmentSettings | null;

  @ApiPropertyOptional({
    description: 'AI configuration',
    type: Object,
    nullable: true,
  })
  aiConfig?: AssessmentAIConfig | null;

  @ApiPropertyOptional({
    description: 'Additional metadata',
    type: Object,
    nullable: true,
  })
  metadata?: AssessmentMetadata | null;

  @ApiProperty({
    description: 'Assessment creation timestamp',
    example: '2024-01-01T00:00:00.000Z',
    format: 'date-time',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'Assessment last update timestamp',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  updatedAt!: Date;
}

/**
 * Create Assessment Response DTO
 *
 * Extends AssessmentResponseDto with additional metadata about the creation operation.
 */
export class CreateAssessmentResponseDto extends AssessmentResponseDto {
  @ApiProperty({
    description: 'Success message',
    example: 'Assessment created successfully',
  })
  message!: string;

  @ApiProperty({
    description: 'HTTP status code',
    example: 201,
  })
  statusCode!: number;
}

/**
 * Update Assessment DTO
 *
 * Comprehensive DTO for updating an existing assessment with full validation.
 * All fields are optional - only provided fields will be updated.
 * Maintains same validation rules as CreateAssessmentDto.
 *
 * Business Rules:
 * - Cannot change organizationId (assessments cannot be transferred)
 * - Cannot change createdBy (creator is immutable)
 * - Slug must remain unique within organization if updated
 * - Scheduled dates must be valid if updated
 * - Only admin or assessment creator (if member) can update
 *
 * @example
 * ```json
 * {
 *   "title": "Updated JavaScript Assessment",
 *   "description": "Updated description",
 *   "isPublished": true,
 *   "passingScore": 75
 * }
 * ```
 */
export class UpdateAssessmentDto {
  @ApiPropertyOptional({
    description:
      'Domain or subject area (e.g., "JavaScript", "Python", "Data Structures")',
    example: 'JavaScript',
    maxLength: 200,
  })
  @IsOptional()
  @IsString({ message: 'Domain must be a string' })
  @MaxLength(200, { message: 'Domain must not exceed 200 characters' })
  @MinLength(1, { message: 'Domain cannot be empty if provided' })
  domain?: string | null;

  @ApiPropertyOptional({
    description: 'Assessment category',
    enum: AssessmentCategory,
    example: AssessmentCategory.TECHNICAL,
    enumName: 'AssessmentCategory',
  })
  @IsOptional()
  @IsEnum(AssessmentCategory, {
    message: `Category must be one of: ${Object.values(AssessmentCategory).join(', ')}`,
  })
  category?: AssessmentCategory;

  @ApiPropertyOptional({
    description: 'Assessment title',
    example: 'Updated JavaScript Fundamentals Assessment',
    minLength: 1,
    maxLength: 200,
  })
  @IsOptional()
  @IsString({ message: 'Title must be a string' })
  @MinLength(1, { message: 'Title cannot be empty' })
  @MaxLength(200, { message: 'Title must not exceed 200 characters' })
  title?: string;

  @ApiPropertyOptional({
    description: 'Assessment description',
    example:
      'An updated comprehensive assessment covering JavaScript fundamentals including ES6+ features.',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(5000, { message: 'Description must not exceed 5000 characters' })
  description?: string | null;

  @ApiPropertyOptional({
    description:
      'URL-friendly identifier. Must be unique within organization if changed.',
    example: 'updated-javascript-fundamentals-assessment',
    minLength: 1,
    maxLength: 200,
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
  })
  @IsOptional()
  @IsString({ message: 'Slug must be a string' })
  @MinLength(1, { message: 'Slug cannot be empty' })
  @MaxLength(200, { message: 'Slug must not exceed 200 characters' })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'Slug must be lowercase alphanumeric with hyphens only (e.g., "my-assessment")',
  })
  slug?: string;

  @ApiPropertyOptional({
    description: 'Instructions for students taking the assessment',
    example:
      'Updated instructions: Please read each question carefully. You have 90 minutes to complete this assessment.',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString({ message: 'Instruction must be a string' })
  @MaxLength(5000, { message: 'Instruction must not exceed 5000 characters' })
  instruction?: string | null;

  @ApiPropertyOptional({
    description: 'Type of assessment',
    enum: AssessmentType,
    example: AssessmentType.MCQ,
    enumName: 'AssessmentType',
  })
  @IsOptional()
  @IsEnum(AssessmentType, {
    message: `Assessment type must be one of: ${Object.values(AssessmentType).join(', ')}`,
  })
  assessmentType?: AssessmentType;

  @ApiPropertyOptional({
    description: 'Method used to create this assessment',
    enum: AssessmentCreationMethod,
    example: AssessmentCreationMethod.HYBRID,
    enumName: 'AssessmentCreationMethod',
  })
  @IsOptional()
  @IsEnum(AssessmentCreationMethod, {
    message: `Creation method must be one of: ${Object.values(AssessmentCreationMethod).join(', ')}`,
  })
  creationMethod?: AssessmentCreationMethod;

  @ApiPropertyOptional({
    description: 'Difficulty level of the assessment',
    enum: AssessmentDifficultyLevel,
    example: AssessmentDifficultyLevel.HARD,
    enumName: 'AssessmentDifficultyLevel',
  })
  @IsOptional()
  @IsEnum(AssessmentDifficultyLevel, {
    message: `Difficulty level must be one of: ${Object.values(AssessmentDifficultyLevel).join(', ')}`,
  })
  difficultyLevel?: AssessmentDifficultyLevel;

  @ApiPropertyOptional({
    description: 'Duration in minutes (null for unlimited)',
    example: 90,
    minimum: 1,
    maximum: 1440, // 24 hours
  })
  @IsOptional()
  @IsInt({ message: 'Duration must be an integer' })
  @Min(1, { message: 'Duration must be at least 1 minute' })
  @Max(1440, { message: 'Duration must not exceed 1440 minutes (24 hours)' })
  @ValidateIf((o) => o.durationMinutes !== null)
  durationMinutes?: number | null;

  @ApiPropertyOptional({
    description: 'Total number of questions',
    example: 30,
    minimum: 0,
  })
  @IsOptional()
  @IsInt({ message: 'Total questions must be an integer' })
  @Min(0, { message: 'Total questions cannot be negative' })
  totalQuestions?: number | null;

  @ApiPropertyOptional({
    description: 'Passing score percentage (0-100)',
    example: 75,
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Passing score must be a number with max 2 decimal places' },
  )
  @Min(0, { message: 'Passing score must be at least 0' })
  @Max(100, { message: 'Passing score must not exceed 100' })
  passingScore?: number | null;

  @ApiPropertyOptional({
    description: 'Maximum number of attempts allowed (null for unlimited)',
    example: 5,
    minimum: 1,
  })
  @IsOptional()
  @IsInt({ message: 'Max attempts must be an integer' })
  @Min(1, { message: 'Max attempts must be at least 1' })
  @ValidateIf((o) => o.maxAttempts !== null)
  maxAttempts?: number | null;

  @ApiPropertyOptional({
    description: 'Whether the assessment is published and visible to students',
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isPublished must be a boolean' })
  @Type(() => Boolean)
  isPublished?: boolean;

  @ApiPropertyOptional({
    description: 'Whether the assessment is active',
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive must be a boolean' })
  @Type(() => Boolean)
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Scheduled start date and time (ISO 8601 format)',
    example: '2024-12-15T00:00:00.000Z',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Scheduled start date must be a valid ISO 8601 date string' },
  )
  @ValidateIf((o) => o.scheduledStartAt !== null)
  scheduledStartAt?: Date | null;

  @ApiPropertyOptional({
    description:
      'Scheduled end date and time (ISO 8601 format). Must be after scheduledStartAt.',
    example: '2024-12-31T23:59:59.000Z',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Scheduled end date must be a valid ISO 8601 date string' },
  )
  @ValidateIf((o) => o.scheduledEndAt !== null)
  scheduledEndAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Assessment settings (proctoring, randomization, etc.)',
    type: AssessmentSettingsDto,
  })
  @IsOptional()
  @IsObject({ message: 'Settings must be an object' })
  @ValidateNested()
  @Type(() => AssessmentSettingsDto)
  settings?: AssessmentSettingsDto;

  @ApiPropertyOptional({
    description:
      'AI configuration for AI-generated or AI-evaluated assessments',
    type: AssessmentAIConfigDto,
  })
  @IsOptional()
  @IsObject({ message: 'AI config must be an object' })
  @ValidateNested()
  @Type(() => AssessmentAIConfigDto)
  aiConfig?: AssessmentAIConfigDto;

  @ApiPropertyOptional({
    description: 'Additional metadata (tags, version, source, etc.)',
    type: AssessmentMetadataDto,
  })
  @IsOptional()
  @IsObject({ message: 'Metadata must be an object' })
  @ValidateNested()
  @Type(() => AssessmentMetadataDto)
  metadata?: AssessmentMetadataDto;
}

/**
 * Update Assessment Response DTO
 *
 * Extends AssessmentResponseDto with additional metadata about the update operation.
 */
export class UpdateAssessmentResponseDto extends AssessmentResponseDto {
  @ApiProperty({
    description: 'Success message',
    example: 'Assessment updated successfully',
  })
  message!: string;

  @ApiProperty({
    description: 'HTTP status code',
    example: 200,
  })
  statusCode!: number;
}

/**
 * Delete Assessment Response DTO
 *
 * Response returned after successfully deleting an assessment.
 * Contains minimal information about the deleted assessment.
 */
export class DeleteAssessmentResponseDto {
  @ApiProperty({
    description: 'Assessment unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({
    description: 'Assessment title',
    example: 'JavaScript Fundamentals Assessment',
  })
  title!: string;

  @ApiProperty({
    description: 'Timestamp when assessment was deleted',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  deletedAt!: Date;
}

/**
 * Sorting Order Enum
 */
export enum SortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

/**
 * Assessment Question Sort Field Enum
 * Defines allowed sort fields for assessment questions listing
 */
export enum AssessmentQuestionSortField {
  ORDER = 'order',
  DIFFICULTY = 'difficulty',
  CREATED_AT = 'createdAt',
}

/**
 * Assessment Sort Field Enum
 * Defines which fields can be used for sorting
 */
export enum AssessmentSortField {
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
  TITLE = 'title',
  DIFFICULTY_LEVEL = 'difficultyLevel',
  PASSING_SCORE = 'passingScore',
  DURATION_MINUTES = 'durationMinutes',
  SCHEDULED_START_AT = 'scheduledStartAt',
  TOTAL_ATTEMPTS = 'totalAttempts', // Sort by number of attempts
}

/**
 * Get All Assessments Query DTO
 *
 * Comprehensive DTO for filtering, pagination, and sorting assessments.
 * Supports advanced search and filtering capabilities.
 *
 * @example
 * ```
 * GET /api/v1/assessments?page=1&limit=10&category=technical&isPublished=true&sortBy=createdAt&sortOrder=DESC
 * ```
 */
export class GetAllAssessmentsQueryDto {
  // Pagination
  @ApiPropertyOptional({
    description: 'Page number (1-based)',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page must be an integer' })
  @Min(1, { message: 'Page must be at least 1' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    example: 10,
    minimum: 1,
    maximum: 100,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer' })
  @Min(1, { message: 'Limit must be at least 1' })
  @Max(100, { message: 'Limit must not exceed 100' })
  limit?: number = 10;

  // Sorting
  @ApiPropertyOptional({
    description: 'Field to sort by',
    enum: AssessmentSortField,
    example: AssessmentSortField.CREATED_AT,
    default: AssessmentSortField.CREATED_AT,
  })
  @IsOptional()
  @IsEnum(AssessmentSortField, {
    message: `Sort field must be one of: ${Object.values(AssessmentSortField).join(', ')}`,
  })
  sortBy?: AssessmentSortField = AssessmentSortField.CREATED_AT;

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: SortOrder,
    example: SortOrder.DESC,
    default: SortOrder.DESC,
  })
  @IsOptional()
  @IsEnum(SortOrder, {
    message: `Sort order must be one of: ${Object.values(SortOrder).join(', ')}`,
  })
  sortOrder?: SortOrder = SortOrder.DESC;

  // Filters - Organization and User
  @ApiPropertyOptional({
    description: 'Filter by organization ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Organization ID must be a valid UUID' })
  organizationId?: string;

  @ApiPropertyOptional({
    description: 'Filter by creator ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Creator ID must be a valid UUID' })
  createdBy?: string;

  // Filters - Assessment Type and Category
  @ApiPropertyOptional({
    description: 'Filter by category',
    enum: AssessmentCategory,
    example: AssessmentCategory.TECHNICAL,
  })
  @IsOptional()
  @IsEnum(AssessmentCategory, {
    message: `Category must be one of: ${Object.values(AssessmentCategory).join(', ')}`,
  })
  category?: AssessmentCategory;

  @ApiPropertyOptional({
    description: 'Filter by assessment type',
    enum: AssessmentType,
    example: AssessmentType.MCQ,
  })
  @IsOptional()
  @IsEnum(AssessmentType, {
    message: `Assessment type must be one of: ${Object.values(AssessmentType).join(', ')}`,
  })
  assessmentType?: AssessmentType;

  @ApiPropertyOptional({
    description: 'Filter by difficulty level',
    enum: AssessmentDifficultyLevel,
    example: AssessmentDifficultyLevel.MEDIUM,
  })
  @IsOptional()
  @IsEnum(AssessmentDifficultyLevel, {
    message: `Difficulty level must be one of: ${Object.values(AssessmentDifficultyLevel).join(', ')}`,
  })
  difficultyLevel?: AssessmentDifficultyLevel;

  @ApiPropertyOptional({
    description: 'Filter by creation method',
    enum: AssessmentCreationMethod,
    example: AssessmentCreationMethod.MANUAL,
  })
  @IsOptional()
  @IsEnum(AssessmentCreationMethod, {
    message: `Creation method must be one of: ${Object.values(AssessmentCreationMethod).join(', ')}`,
  })
  creationMethod?: AssessmentCreationMethod;

  // Filters - Status
  @ApiPropertyOptional({
    description: 'Filter by published status',
    example: true,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean({ message: 'isPublished must be a boolean' })
  isPublished?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by active status',
    example: true,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean({ message: 'isActive must be a boolean' })
  isActive?: boolean;

  // Filters - Domain
  @ApiPropertyOptional({
    description: 'Filter by domain (exact match)',
    example: 'JavaScript',
    maxLength: 200,
  })
  @IsOptional()
  @IsString({ message: 'Domain must be a string' })
  @MaxLength(200, { message: 'Domain must not exceed 200 characters' })
  domain?: string;

  // Filters - Search
  @ApiPropertyOptional({
    description:
      'Search in title and description (case-insensitive partial match)',
    example: 'javascript',
    maxLength: 200,
  })
  @IsOptional()
  @IsString({ message: 'Search query must be a string' })
  @MaxLength(200, { message: 'Search query must not exceed 200 characters' })
  search?: string;

  @ApiPropertyOptional({
    description:
      'Search in metadata tags (case-insensitive partial match). Searches if any tag contains the search term.',
    example: 'coding',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Tags search must be a string' })
  @MaxLength(100, { message: 'Tags search must not exceed 100 characters' })
  @MinLength(1, { message: 'Tags search cannot be empty if provided' })
  tagsSearch?: string;

  // Filters - Date Ranges
  @ApiPropertyOptional({
    description: 'Filter assessments created after this date (ISO 8601)',
    example: '2024-01-01T00:00:00.000Z',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'createdAfter must be a valid ISO 8601 date string' },
  )
  createdAfter?: string;

  @ApiPropertyOptional({
    description: 'Filter assessments created before this date (ISO 8601)',
    example: '2024-12-31T23:59:59.000Z',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'createdBefore must be a valid ISO 8601 date string' },
  )
  createdBefore?: string;

  @ApiPropertyOptional({
    description:
      'Filter assessments scheduled to start after this date (ISO 8601)',
    example: '2024-01-01T00:00:00.000Z',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'scheduledAfter must be a valid ISO 8601 date string' },
  )
  scheduledAfter?: string;

  @ApiPropertyOptional({
    description:
      'Filter assessments scheduled to start before this date (ISO 8601)',
    example: '2024-12-31T23:59:59.000Z',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'scheduledBefore must be a valid ISO 8601 date string' },
  )
  scheduledBefore?: string;

  // Filters - Numeric Ranges
  @ApiPropertyOptional({
    description: 'Filter by minimum duration in minutes',
    example: 30,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'minDuration must be an integer' })
  @Min(1, { message: 'minDuration must be at least 1' })
  minDuration?: number;

  @ApiPropertyOptional({
    description: 'Filter by maximum duration in minutes',
    example: 120,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'maxDuration must be an integer' })
  @Min(1, { message: 'maxDuration must be at least 1' })
  maxDuration?: number;

  @ApiPropertyOptional({
    description: 'Filter by minimum passing score',
    example: 70,
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'minPassingScore must be a number' },
  )
  @Min(0, { message: 'minPassingScore must be at least 0' })
  @Max(100, { message: 'minPassingScore must not exceed 100' })
  minPassingScore?: number;

  @ApiPropertyOptional({
    description: 'Filter by maximum passing score',
    example: 100,
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'maxPassingScore must be a number' },
  )
  @Min(0, { message: 'maxPassingScore must be at least 0' })
  @Max(100, { message: 'maxPassingScore must not exceed 100' })
  maxPassingScore?: number;
}

/**
 * Pagination Metadata DTO
 */
export class PaginationMetadataDto {
  @ApiProperty({
    description: 'Current page number',
    example: 1,
  })
  page!: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 10,
  })
  limit!: number;

  @ApiProperty({
    description: 'Total number of items',
    example: 100,
  })
  totalItems!: number;

  @ApiProperty({
    description: 'Total number of pages',
    example: 10,
  })
  totalPages!: number;

  @ApiProperty({
    description: 'Whether there is a next page',
    example: true,
  })
  hasNextPage!: boolean;

  @ApiProperty({
    description: 'Whether there is a previous page',
    example: false,
  })
  hasPreviousPage!: boolean;
}

/**
 * Get All Assessments Response DTO
 */
export class GetAllAssessmentsResponseDto {
  @ApiProperty({
    description: 'Array of assessments',
    type: [AssessmentResponseDto],
    isArray: true,
  })
  items!: AssessmentResponseDto[];

  @ApiProperty({
    description: 'Pagination metadata',
    type: PaginationMetadataDto,
  })
  pagination!: PaginationMetadataDto;
}

/**
 * Assessment Statistics DTO
 * Computed statistics for an assessment
 */
export class AssessmentStatisticsDto {
  @ApiProperty({
    description: 'Total number of questions in the assessment',
    example: 25,
    minimum: 0,
  })
  totalQuestions!: number;

  @ApiProperty({
    description: 'Total number of attempts across all students',
    example: 156,
    minimum: 0,
  })
  totalAttempts!: number;

  @ApiProperty({
    description: 'Number of completed attempts',
    example: 142,
    minimum: 0,
  })
  completedAttempts!: number;

  @ApiProperty({
    description: 'Number of in-progress attempts',
    example: 14,
    minimum: 0,
  })
  inProgressAttempts!: number;

  @ApiProperty({
    description: 'Average score across all completed attempts (0-100)',
    example: 78.5,
    nullable: true,
    minimum: 0,
    maximum: 100,
  })
  averageScore!: number | null;

  @ApiProperty({
    description: 'Highest score achieved (0-100)',
    example: 98.5,
    nullable: true,
    minimum: 0,
    maximum: 100,
  })
  highestScore!: number | null;

  @ApiProperty({
    description: 'Lowest score achieved (0-100)',
    example: 42.0,
    nullable: true,
    minimum: 0,
    maximum: 100,
  })
  lowestScore!: number | null;

  @ApiProperty({
    description: 'Pass rate percentage (0-100)',
    example: 68.3,
    nullable: true,
    minimum: 0,
    maximum: 100,
  })
  passRate!: number | null;

  @ApiProperty({
    description: 'Average time spent in seconds',
    example: 3420,
    nullable: true,
    minimum: 0,
  })
  averageTimeSpent!: number | null;

  @ApiProperty({
    description: 'Number of unique students who attempted',
    example: 89,
    minimum: 0,
  })
  uniqueStudents!: number;
}

/**
 * Assessment Detail Response DTO
 * Comprehensive assessment details with computed statistics
 */
export class AssessmentDetailResponseDto extends AssessmentResponseDto {
  @ApiProperty({
    description: 'Computed statistics for the assessment',
    type: AssessmentStatisticsDto,
  })
  statistics!: AssessmentStatisticsDto;
}

/**
 * Get Assessment Questions Query DTO
 *
 * Controls sorting and visibility options when listing questions
 * for a specific assessment.
 */
export class GetAssessmentQuestionsQueryDto {
  @ApiPropertyOptional({
    description:
      'Include correct answers and grading data when available. Only administrators and members can enable this flag.',
    example: false,
    default: false,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean({ message: 'includeCorrectAnswers must be a boolean' })
  includeCorrectAnswers?: boolean = false;

  @ApiPropertyOptional({
    description: 'Field to sort questions by',
    enum: AssessmentQuestionSortField,
    example: AssessmentQuestionSortField.ORDER,
    default: AssessmentQuestionSortField.ORDER,
  })
  @IsOptional()
  @IsEnum(AssessmentQuestionSortField, {
    message: `sortBy must be one of: ${Object.values(AssessmentQuestionSortField).join(', ')}`,
  })
  sortBy?: AssessmentQuestionSortField = AssessmentQuestionSortField.ORDER;

  @ApiPropertyOptional({
    description: 'Sort order direction',
    enum: SortOrder,
    example: SortOrder.ASC,
    default: SortOrder.ASC,
  })
  @IsOptional()
  @IsEnum(SortOrder, {
    message: `sortOrder must be one of: ${Object.values(SortOrder).join(', ')}`,
  })
  sortOrder?: SortOrder = SortOrder.ASC;
}

/**
 * Get Assessment Questions Response DTO
 *
 * Represents the question collection returned for an assessment.
 */
export class GetAssessmentQuestionsResponseDto {
  @ApiProperty({
    description: 'Array of assessment questions',
    type: [QuestionResponseDto],
  })
  questions!: QuestionResponseDto[];

  @ApiProperty({
    description: 'Number of questions returned in the response',
    example: 10,
  })
  count!: number;
}

/**
 * Reorder Assessment Question Update DTO
 *
 * Represents a single question order update instruction.
 */
export class ReorderAssessmentQuestionUpdateDto {
  @ApiProperty({
    description: 'Question UUID to update',
    example: '650e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsUUID('4', { message: 'questionId must be a valid UUID v4' })
  questionId!: string;

  @ApiProperty({
    description:
      'New order position for the question (must be unique within the assessment)',
    example: 3,
    minimum: 0,
  })
  @IsInt({ message: 'order must be an integer value' })
  @Min(0, { message: 'order must be zero or a positive integer' })
  @Max(1000000, {
    message: 'order must not exceed 1,000,000 to prevent overflow issues',
  })
  order!: number;
}

/**
 * Reorder Assessment Questions Request DTO
 *
 * Payload for bulk reordering of questions within an assessment.
 */
export class ReorderAssessmentQuestionsRequestDto {
  @ApiProperty({
    description:
      'Array of question reorder instructions. Each question must be listed exactly once with its new order value.',
    type: [ReorderAssessmentQuestionUpdateDto],
  })
  @IsArray({ message: 'updates must be an array' })
  @ArrayNotEmpty({ message: 'updates must contain at least one entry' })
  @ArrayMinSize(1, {
    message: 'At least one question update must be provided',
  })
  @ValidateNested({ each: true })
  @Type(() => ReorderAssessmentQuestionUpdateDto)
  updates!: ReorderAssessmentQuestionUpdateDto[];
}

/**
 * Reorder Assessment Questions Response DTO
 *
 * Contains the updated question collection with their new order positions.
 */
export class ReorderAssessmentQuestionsResponseDto {
  @ApiProperty({
    description: 'Updated questions with their new order values applied',
    type: [QuestionResponseDto],
  })
  questions!: QuestionResponseDto[];

  @ApiProperty({
    description: 'Number of questions updated',
    example: 3,
  })
  count!: number;
}

/**
 * Publish Assessment Response DTO
 * Response after successfully publishing an assessment
 */
export class PublishAssessmentResponseDto extends AssessmentResponseDto {
  @ApiProperty({
    description: 'Public URL for the published assessment',
    example:
      'https://api.example.com/assessments/javascript-fundamentals-assessment',
  })
  publicUrl!: string;

  @ApiProperty({
    description: 'Shareable link for students',
    example:
      'https://app.example.com/take-assessment/javascript-fundamentals-assessment',
  })
  shareableLink!: string;

  @ApiProperty({
    description: 'Timestamp when the assessment was published',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  publishedAt!: Date;

  @ApiProperty({
    description: 'Number of questions in the published assessment',
    example: 25,
    minimum: 1,
  })
  questionCount!: number;
}

/**
 * Unpublish Assessment Response DTO
 * Response after successfully unpublishing an assessment
 */
export class UnpublishAssessmentResponseDto extends AssessmentResponseDto {
  @ApiProperty({
    description: 'Number of active student attempts that will be terminated',
    example: 3,
    minimum: 0,
  })
  activeAttemptsCount!: number;

  @ApiProperty({
    description: 'Warning message if there are active attempts',
    example:
      'Warning: 3 student(s) currently taking this assessment will have their attempts terminated.',
    required: false,
  })
  warningMessage?: string;

  @ApiProperty({
    description: 'Timestamp when the assessment was unpublished',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  unpublishedAt!: Date;
}

/**
 * Activate Assessment Response DTO
 * Response after successfully activating an assessment
 */
export class ActivateAssessmentResponseDto extends AssessmentResponseDto {
  @ApiProperty({
    description: 'Timestamp when the assessment was activated',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  activatedAt!: Date;

  @ApiProperty({
    description: 'Information message about the activation',
    example: 'Assessment is now active and available for student attempts.',
  })
  statusMessage!: string;
}

/**
 * Deactivate Assessment Response DTO
 * Response after successfully deactivating an assessment
 */
export class DeactivateAssessmentResponseDto extends AssessmentResponseDto {
  @ApiProperty({
    description: 'Timestamp when the assessment was deactivated',
    example: '2024-01-20T08:45:00.000Z',
    format: 'date-time',
  })
  deactivatedAt!: Date;

  @ApiProperty({
    description: 'Information message about the deactivation status',
    example:
      'Assessment is now inactive. Students cannot start new attempts until it is reactivated.',
  })
  statusMessage!: string;
}

/**
 * Update Assessment Settings Response DTO
 * Response after successfully updating assessment settings
 */
export class UpdateAssessmentSettingsResponseDto {
  @ApiProperty({
    description: 'Assessment ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id!: string;

  @ApiProperty({
    description: 'Updated assessment settings',
    type: () => AssessmentSettingsDto,
  })
  settings!: AssessmentSettingsDto;

  @ApiProperty({
    description: 'Timestamp when the settings were updated',
    example: '2024-02-01T09:15:00.000Z',
    format: 'date-time',
  })
  updatedAt!: Date;

  @ApiProperty({
    description: 'Whether the assessment is currently published',
    example: true,
  })
  isPublished!: boolean;

  @ApiProperty({
    description: 'Whether the assessment is currently active',
    example: false,
  })
  isActive!: boolean;
}

/**
 * Update Assessment Schedule DTO
 * Payload for updating assessment start/end schedule
 */
export class UpdateAssessmentScheduleDto {
  @ApiPropertyOptional({
    description:
      'Scheduled start date/time (ISO 8601). Use null to remove the start schedule.',
    example: '2024-03-01T09:00:00.000Z',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @ValidateIf(
    (obj) =>
      obj.scheduledStartAt !== null && obj.scheduledStartAt !== undefined,
  )
  @IsDateString(
    {},
    { message: 'scheduledStartAt must be a valid ISO 8601 date string' },
  )
  scheduledStartAt?: string | null;

  @ApiPropertyOptional({
    description:
      'Scheduled end date/time (ISO 8601). Must be after scheduledStartAt if both are provided. Use null to remove the end schedule.',
    example: '2024-03-15T17:00:00.000Z',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @ValidateIf(
    (obj) => obj.scheduledEndAt !== null && obj.scheduledEndAt !== undefined,
  )
  @IsDateString(
    {},
    { message: 'scheduledEndAt must be a valid ISO 8601 date string' },
  )
  scheduledEndAt?: string | null;
}

/**
 * Update Assessment Schedule Response DTO
 * Response after updating assessment schedule
 */
export class UpdateAssessmentScheduleResponseDto {
  @ApiProperty({
    description: 'Assessment ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id!: string;

  @ApiPropertyOptional({
    description:
      'Scheduled start date/time (ISO 8601) or null if not scheduled',
    example: '2024-03-01T09:00:00.000Z',
    type: String,
    nullable: true,
  })
  scheduledStartAt!: string | null;

  @ApiPropertyOptional({
    description: 'Scheduled end date/time (ISO 8601) or null if not scheduled',
    example: '2024-03-15T17:00:00.000Z',
    type: String,
    nullable: true,
  })
  scheduledEndAt!: string | null;

  @ApiProperty({
    description: 'Timestamp when the schedule was updated',
    example: '2024-02-10T11:45:00.000Z',
    format: 'date-time',
  })
  updatedAt!: Date;

  @ApiProperty({
    description: 'Whether the assessment is currently published',
    example: true,
  })
  isPublished!: boolean;

  @ApiProperty({
    description: 'Whether the assessment is currently active',
    example: true,
  })
  isActive!: boolean;
}

/**
 * Available Assessment Response DTO
 *
 * Represents an assessment available to a student with additional
 * information about attempts and performance.
 */
export class AvailableAssessmentResponseDto extends AssessmentResponseDto {
  @ApiPropertyOptional({
    description:
      'Number of remaining attempts. null if unlimited (maxAttempts is null)',
    example: 2,
    nullable: true,
  })
  remainingAttempts?: number | null;

  @ApiPropertyOptional({
    description:
      'Best score achieved by the student across all completed attempts (percentage)',
    example: 85.5,
    nullable: true,
  })
  bestScore?: number | null;

  @ApiPropertyOptional({
    description: 'Time limit in minutes for the assessment',
    example: 60,
    nullable: true,
  })
  timeLimit?: number | null;
}

/**
 * Get Available Assessments Response DTO
 *
 * Response containing list of available assessments for the current student.
 */
export class GetAvailableAssessmentsResponseDto {
  @ApiProperty({
    description: 'Array of available assessments',
    type: [AvailableAssessmentResponseDto],
  })
  items!: AvailableAssessmentResponseDto[];

  @ApiProperty({
    description: 'Total number of available assessments',
    example: 5,
  })
  count!: number;
}

/**
 * Assessment Preview Response DTO
 *
 * Lightweight preview of an assessment without questions.
 * Contains only essential information needed before starting an attempt.
 */
export class AssessmentPreviewResponseDto {
  @ApiProperty({
    description: 'Assessment unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({
    description: 'Assessment title',
    example: 'JavaScript Fundamentals Assessment',
  })
  title!: string;

  @ApiPropertyOptional({
    description: 'Assessment description',
    example: 'A comprehensive assessment covering JavaScript fundamentals.',
    nullable: true,
  })
  description?: string | null;

  @ApiPropertyOptional({
    description: 'Duration in minutes',
    example: 60,
    nullable: true,
  })
  durationMinutes?: number | null;

  @ApiPropertyOptional({
    description: 'Total number of questions',
    example: 25,
    nullable: true,
  })
  totalQuestions?: number | null;

  @ApiPropertyOptional({
    description: 'Passing score percentage',
    example: 70,
    nullable: true,
  })
  passingScore?: number | null;

  @ApiPropertyOptional({
    description: 'Instructions for students',
    example: 'Please read each question carefully before answering.',
    nullable: true,
  })
  instruction?: string | null;

  @ApiProperty({
    description: 'Assessment category',
    enum: AssessmentCategory,
    example: AssessmentCategory.TECHNICAL,
    enumName: 'AssessmentCategory',
  })
  category!: AssessmentCategory;

  @ApiProperty({
    description: 'Type of assessment',
    enum: AssessmentType,
    example: AssessmentType.MCQ,
    enumName: 'AssessmentType',
  })
  assessmentType!: AssessmentType;

  @ApiProperty({
    description: 'Difficulty level',
    enum: AssessmentDifficultyLevel,
    example: AssessmentDifficultyLevel.MEDIUM,
    enumName: 'AssessmentDifficultyLevel',
  })
  difficultyLevel!: AssessmentDifficultyLevel;

  @ApiPropertyOptional({
    description: 'Maximum number of attempts allowed',
    example: 3,
    nullable: true,
  })
  maxAttempts?: number | null;
}

/**
 * Assessment Eligibility Response DTO
 *
 * Indicates whether a student can take an assessment and provides
 * a reason if they cannot.
 */
export class AssessmentEligibilityResponseDto {
  @ApiProperty({
    description: 'Whether the student can take the assessment',
    example: true,
  })
  canTake!: boolean;

  @ApiPropertyOptional({
    description:
      'Reason why the student cannot take the assessment (only present if canTake is false)',
    example: 'Maximum attempts exceeded',
    nullable: true,
  })
  reason?: string | null;
}

/**
 * Start Assessment Attempt Response DTO
 *
 * Response returned when a student successfully starts a new assessment attempt.
 * Contains the attempt ID and the questions for the attempt (randomized if configured).
 */
export class StartAssessmentAttemptResponseDto {
  @ApiProperty({
    description: 'Unique identifier for the assessment attempt',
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
    description: 'Attempt number (1-based)',
    example: 1,
    minimum: 1,
  })
  attemptNumber!: number;

  @ApiProperty({
    description: 'Timestamp when the attempt was started',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  startedAt!: Date;

  @ApiProperty({
    description:
      'Array of questions for this attempt (randomized if configured)',
    type: [QuestionResponseDto],
  })
  questions!: QuestionResponseDto[];

  @ApiProperty({
    description: 'Number of questions in this attempt',
    example: 25,
    minimum: 0,
  })
  questionCount!: number;

  @ApiPropertyOptional({
    description: 'Duration limit in minutes (null for unlimited)',
    example: 60,
    nullable: true,
  })
  durationMinutes?: number | null;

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
}
