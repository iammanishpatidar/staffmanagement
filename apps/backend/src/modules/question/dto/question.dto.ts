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
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
  ValidateIf,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  AssessmentQuestionType,
  AssessmentQuestionDifficulty,
  type MCQQuestionData,
  type CodeQuestionData,
  type AIInterviewQuestionData,
  type QuestionData,
  type AssessmentQuestionMetadata,
} from '@acme/database';

/**
 * MCQ Option DTO
 * Represents a single option in an MCQ question
 */
export class MCQOptionDto {
  @ApiProperty({
    description: 'Option unique identifier',
    example: 'opt-1',
    minLength: 1,
    maxLength: 100,
  })
  @IsString({ message: 'Option ID must be a string' })
  @IsNotEmpty({ message: 'Option ID is required' })
  @MinLength(1, { message: 'Option ID cannot be empty' })
  @MaxLength(100, { message: 'Option ID must not exceed 100 characters' })
  id!: string;

  @ApiProperty({
    description: 'Option text',
    example: 'var is used for block-scoped variables',
    minLength: 1,
    maxLength: 5000,
  })
  @IsString({ message: 'Option text must be a string' })
  @IsNotEmpty({ message: 'Option text is required' })
  @MinLength(1, { message: 'Option text cannot be empty' })
  @MaxLength(5000, { message: 'Option text must not exceed 5000 characters' })
  text!: string;

  @ApiPropertyOptional({
    description: 'Whether this option is correct (for grading)',
    example: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isCorrect must be a boolean' })
  isCorrect?: boolean;

  @ApiPropertyOptional({
    description: 'Explanation for this option (shown after submission)',
    example: 'Actually, var is function-scoped, not block-scoped',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString({ message: 'Explanation must be a string' })
  @MaxLength(2000, { message: 'Explanation must not exceed 2000 characters' })
  explanation?: string;
}

/**
 * MCQ Question Data DTO
 * Comprehensive validation for MCQ question data
 */
export class MCQQuestionDataDto implements MCQQuestionData {
  @ApiProperty({
    description: 'Array of options for the MCQ question',
    type: [MCQOptionDto],
    minimum: 2,
    maximum: 10,
  })
  @IsArray({ message: 'Options must be an array' })
  @ArrayMinSize(2, { message: 'MCQ question must have at least 2 options' })
  @ArrayMaxSize(10, {
    message: 'MCQ question cannot have more than 10 options',
  })
  @ValidateNested({ each: true })
  @Type(() => MCQOptionDto)
  options!: MCQOptionDto[];

  @ApiPropertyOptional({
    description:
      'Array of correct option IDs (for validation). Required for auto-grading.',
    type: [String],
    example: ['opt-2', 'opt-3'],
  })
  @IsOptional()
  @IsArray({ message: 'Correct answers must be an array' })
  @IsString({ each: true, message: 'Each correct answer must be a string' })
  @ArrayMinSize(1, { message: 'At least one correct answer must be provided' })
  correctAnswers?: string[];

  @ApiPropertyOptional({
    description:
      'General explanation for the question (shown after submission)',
    example: 'let and const are block-scoped, while var is function-scoped.',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString({ message: 'Explanation must be a string' })
  @MaxLength(5000, { message: 'Explanation must not exceed 5000 characters' })
  explanation?: string;

  @ApiPropertyOptional({
    description:
      'Whether to allow partial credit for multiple choice questions',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'allowPartialCredit must be a boolean' })
  allowPartialCredit?: boolean;
}

/**
 * Test Case DTO for Code Questions
 * Represents a single test case
 */
export class CodeTestCaseDto {
  @ApiProperty({
    description: 'Test case input',
    example: '5, 3',
    maxLength: 5000,
  })
  @IsString({ message: 'Input must be a string' })
  @IsNotEmpty({ message: 'Input is required' })
  @MaxLength(5000, { message: 'Input must not exceed 5000 characters' })
  input!: string;

  @ApiProperty({
    description: 'Expected output for this test case',
    example: '8',
    maxLength: 5000,
  })
  @IsString({ message: 'Expected output must be a string' })
  @IsNotEmpty({ message: 'Expected output is required' })
  @MaxLength(5000, {
    message: 'Expected output must not exceed 5000 characters',
  })
  expectedOutput!: string;

  @ApiPropertyOptional({
    description: 'Whether this test case is hidden from students',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isHidden must be a boolean' })
  isHidden?: boolean;
}

/**
 * Code Question Data DTO
 * Comprehensive validation for code question data
 */
export class CodeQuestionDataDto implements CodeQuestionData {
  @ApiPropertyOptional({
    description: 'Programming language for the code question',
    example: 'javascript',
    enum: [
      'javascript',
      'typescript',
      'python',
      'java',
      'cpp',
      'csharp',
      'go',
      'rust',
      'ruby',
      'php',
    ],
  })
  @IsOptional()
  @IsString({ message: 'Language must be a string' })
  @MaxLength(50, { message: 'Language must not exceed 50 characters' })
  language?: string;

  @ApiPropertyOptional({
    description: 'Starter code provided to students',
    example: 'function add(a, b) {\n  // Your code here\n}',
    maxLength: 10000,
  })
  @IsOptional()
  @IsString({ message: 'Starter code must be a string' })
  @MaxLength(10000, {
    message: 'Starter code must not exceed 10000 characters',
  })
  starterCode?: string;

  @ApiPropertyOptional({
    description: 'Test cases to validate the solution',
    type: [CodeTestCaseDto],
    minimum: 1,
    maximum: 50,
  })
  @IsOptional()
  @IsArray({ message: 'Test cases must be an array' })
  @ArrayMinSize(1, { message: 'At least one test case is required' })
  @ArrayMaxSize(50, { message: 'Cannot have more than 50 test cases' })
  @ValidateNested({ each: true })
  @Type(() => CodeTestCaseDto)
  testCases?: CodeTestCaseDto[];

  @ApiPropertyOptional({
    description: 'Reference solution (for grading reference)',
    example: 'function add(a, b) {\n  return a + b;\n}',
    maxLength: 10000,
  })
  @IsOptional()
  @IsString({ message: 'Solution must be a string' })
  @MaxLength(10000, { message: 'Solution must not exceed 10000 characters' })
  solution?: string;
}

/**
 * AI Interview Question Data DTO
 * Comprehensive validation for AI interview question data
 */
export class AIInterviewQuestionDataDto implements AIInterviewQuestionData {
  @ApiPropertyOptional({
    description:
      'AI prompt/context for the interview (instructions for AI evaluator)',
    example:
      'Evaluate the candidate on communication skills, technical knowledge, and problem-solving approach.',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString({ message: 'Prompt must be a string' })
  @MaxLength(5000, { message: 'Prompt must not exceed 5000 characters' })
  prompt?: string;

  @ApiPropertyOptional({
    description: 'Criteria for AI evaluation',
    type: [String],
    example: [
      'clarity',
      'technical accuracy',
      'problem-solving approach',
      'communication',
    ],
  })
  @IsOptional()
  @IsArray({ message: 'Evaluation criteria must be an array' })
  @IsString({ each: true, message: 'Each criterion must be a string' })
  @ArrayMaxSize(20, { message: 'Cannot have more than 20 evaluation criteria' })
  @MaxLength(200, {
    each: true,
    message: 'Each criterion must not exceed 200 characters',
  })
  evaluationCriteria?: string[];

  @ApiPropertyOptional({
    description: 'Expected duration for the interview question (in seconds)',
    example: 600,
    minimum: 30,
    maximum: 3600,
  })
  @IsOptional()
  @IsInt({ message: 'Expected duration must be an integer' })
  @Min(30, { message: 'Expected duration must be at least 30 seconds' })
  @Max(3600, {
    message: 'Expected duration must not exceed 3600 seconds (1 hour)',
  })
  expectedDuration?: number;
}

/**
 * Question Metadata DTO
 * Validates the structure of question metadata
 */
export class QuestionMetadataDto implements AssessmentQuestionMetadata {
  @ApiPropertyOptional({
    description: 'Tags for categorizing the question',
    type: [String],
    example: ['arrays', 'loops', 'javascript'],
    isArray: true,
  })
  @IsOptional()
  @IsArray({ message: 'Tags must be an array' })
  @IsString({ each: true, message: 'Each tag must be a string' })
  @MinLength(1, { each: true, message: 'Tags cannot be empty' })
  @MaxLength(50, {
    each: true,
    message: 'Each tag must not exceed 50 characters',
  })
  @ArrayMaxSize(20, { message: 'Cannot have more than 20 tags' })
  tags?: string[];

  @ApiPropertyOptional({
    description: 'Source of the question',
    example: 'leetcode',
    maxLength: 200,
  })
  @IsOptional()
  @IsString({ message: 'Source must be a string' })
  @MaxLength(200, { message: 'Source must not exceed 200 characters' })
  source?: string;

  @ApiPropertyOptional({
    description: 'Version of the question',
    example: '1.0.0',
    maxLength: 20,
    pattern: '^\\d+\\.\\d+\\.\\d+$',
  })
  @IsOptional()
  @IsString({ message: 'Version must be a string' })
  @MaxLength(20, { message: 'Version must not exceed 20 characters' })
  @Matches(/^\d+\.\d+\.\d+$/, {
    message: 'Version must be in semantic version format (e.g., 1.0.0)',
  })
  version?: string;

  @ApiPropertyOptional({
    description: 'Whether the question was generated by AI',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'aiGenerated must be a boolean' })
  aiGenerated?: boolean;
}

/**
 * Question Data DTO (without assessmentId)
 *
 * Represents the data for a single question within a create request.
 * Used both for single question creation and as part of bulk creation.
 */
export class QuestionDataDto {
  @ApiProperty({
    description: 'Type of the question',
    enum: AssessmentQuestionType,
    example: AssessmentQuestionType.MCQ_SINGLE,
    enumName: 'AssessmentQuestionType',
  })
  @IsEnum(AssessmentQuestionType, {
    message: `Question type must be one of: ${Object.values(AssessmentQuestionType).join(', ')}`,
  })
  @IsNotEmpty({ message: 'Question type is required' })
  questionType!: AssessmentQuestionType;

  @ApiProperty({
    description: 'Question text/prompt',
    example: 'Which keyword is used for block-scoped variables in JavaScript?',
    minLength: 1,
    maxLength: 10000,
  })
  @IsString({ message: 'Question text must be a string' })
  @IsNotEmpty({ message: 'Question text is required' })
  @MinLength(1, { message: 'Question text cannot be empty' })
  @MaxLength(10000, {
    message: 'Question text must not exceed 10000 characters',
  })
  questionText!: string;

  @ApiPropertyOptional({
    description:
      'Question-specific data (structure depends on questionType). ' +
      'For MCQ: options and correct answers. ' +
      'For Code: language, starter code, test cases. ' +
      'For AI Interview: prompt and evaluation criteria.',
    oneOf: [
      { $ref: '#/components/schemas/MCQQuestionDataDto' },
      { $ref: '#/components/schemas/CodeQuestionDataDto' },
      { $ref: '#/components/schemas/AIInterviewQuestionDataDto' },
    ],
    example: {
      options: [
        { id: 'opt-1', text: 'var', isCorrect: false },
        { id: 'opt-2', text: 'let', isCorrect: true },
      ],
      correctAnswers: ['opt-2'],
    },
  })
  @IsOptional()
  @IsObject({ message: 'Question data must be an object' })
  @ValidateNested()
  @Type(() => Object, {
    discriminator: {
      property: '__type',
      subTypes: [
        { value: MCQQuestionDataDto, name: 'mcq' },
        { value: CodeQuestionDataDto, name: 'code' },
        { value: AIInterviewQuestionDataDto, name: 'ai_interview' },
      ],
    },
    keepDiscriminatorProperty: false,
  })
  questionData?: QuestionData;

  @ApiPropertyOptional({
    description: 'Points awarded for correct answer',
    example: 10,
    minimum: 0,
    maximum: 1000,
  })
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Points must be a number with max 2 decimal places' },
  )
  @Min(0, { message: 'Points must be at least 0' })
  @Max(1000, { message: 'Points must not exceed 1000' })
  @ValidateIf((o) => o.points !== null)
  points?: number | null;

  @ApiPropertyOptional({
    description: 'Difficulty level of the question',
    enum: AssessmentQuestionDifficulty,
    example: AssessmentQuestionDifficulty.MEDIUM,
    enumName: 'AssessmentQuestionDifficulty',
    default: AssessmentQuestionDifficulty.MEDIUM,
  })
  @IsOptional()
  @IsEnum(AssessmentQuestionDifficulty, {
    message: `Difficulty must be one of: ${Object.values(AssessmentQuestionDifficulty).join(', ')}`,
  })
  difficulty?: AssessmentQuestionDifficulty;

  @ApiPropertyOptional({
    description:
      'Order/position of question in assessment (must be unique within assessment). ' +
      'If not provided, questions are ordered by creation time.',
    example: 1,
    minimum: 1,
    maximum: 10000,
  })
  @IsOptional()
  @IsInt({ message: 'Order must be an integer' })
  @Min(1, { message: 'Order must be at least 1' })
  @Max(10000, { message: 'Order must not exceed 10000' })
  @ValidateIf((o) => o.order !== null)
  order?: number | null;

  @ApiPropertyOptional({
    description: 'Time limit for this question in seconds (null for no limit)',
    example: 180,
    minimum: 10,
    maximum: 7200,
  })
  @IsOptional()
  @IsInt({ message: 'Time limit must be an integer' })
  @Min(10, { message: 'Time limit must be at least 10 seconds' })
  @Max(7200, { message: 'Time limit must not exceed 7200 seconds (2 hours)' })
  @ValidateIf((o) => o.timeLimit !== null)
  timeLimit?: number | null;

  @ApiPropertyOptional({
    description: 'Skill tags for categorizing the question',
    type: [String],
    example: ['javascript', 'variables', 'scope'],
    isArray: true,
    maxItems: 20,
  })
  @IsOptional()
  @IsArray({ message: 'Skill tags must be an array' })
  @IsString({ each: true, message: 'Each skill tag must be a string' })
  @MinLength(1, { each: true, message: 'Skill tags cannot be empty' })
  @MaxLength(50, {
    each: true,
    message: 'Each skill tag must not exceed 50 characters',
  })
  @ArrayMaxSize(20, { message: 'Cannot have more than 20 skill tags' })
  skillTags?: string[];

  @ApiPropertyOptional({
    description: 'Whether answering this question is required',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isRequired must be a boolean' })
  @Type(() => Boolean)
  isRequired?: boolean;

  @ApiPropertyOptional({
    description: 'Additional metadata (tags, source, version, etc.)',
    type: QuestionMetadataDto,
  })
  @IsOptional()
  @IsObject({ message: 'Metadata must be an object' })
  @ValidateNested()
  @Type(() => QuestionMetadataDto)
  metadata?: QuestionMetadataDto;
}

/**
 * Create Question DTO
 *
 * Comprehensive DTO for creating assessment question(s) with full validation.
 * Supports both single and bulk question creation:
 * - Single: Provide all question fields directly
 * - Bulk: Provide assessmentId and questions array
 *
 * Business Rules:
 * - For bulk creation: maximum 50 questions per request
 * - Question type determines the structure of questionData
 * - MCQ questions must have at least 2 options
 * - Order must be unique within assessment if provided
 * - Points must be non-negative
 * - Time limit must be positive if provided
 *
 * @example Single Question
 * ```json
 * {
 *   "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
 *   "questionType": "mcq_single",
 *   "questionText": "What is JavaScript?",
 *   "questionData": { ... },
 *   "points": 10,
 *   "difficulty": "easy"
 * }
 * ```
 *
 * @example Multiple Questions
 * ```json
 * {
 *   "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
 *   "questions": [
 *     { "questionType": "mcq_single", "questionText": "...", ... },
 *     { "questionType": "short_answer", "questionText": "...", ... }
 *   ]
 * }
 * ```
 */
export class CreateQuestionDto extends QuestionDataDto {
  @ApiProperty({
    description: 'Assessment ID that this question belongs to',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsUUID('4', {
    message: 'Invalid assessment ID format. Must be a valid UUID.',
  })
  @IsNotEmpty({ message: 'Assessment ID is required' })
  assessmentId!: string;

  @ApiPropertyOptional({
    description:
      'Array of questions to create (for bulk creation). ' +
      'If provided, all other question fields at root level are ignored. ' +
      'Maximum 50 questions per request.',
    type: [QuestionDataDto],
    minItems: 1,
    maxItems: 50,
  })
  @IsOptional()
  @IsArray({ message: 'Questions must be an array' })
  @ArrayMinSize(1, { message: 'At least one question is required' })
  @ArrayMaxSize(50, {
    message: 'Cannot create more than 50 questions at once',
  })
  @ValidateNested({ each: true })
  @Type(() => QuestionDataDto)
  questions?: QuestionDataDto[];
}

/**
 * Question Response DTO
 *
 * Represents the complete question data returned by the API.
 * Includes all question fields with proper typing.
 */
export class QuestionResponseDto {
  @ApiProperty({
    description: 'Question unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({
    description: 'Assessment ID that this question belongs to',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  assessmentId!: string;

  @ApiProperty({
    description: 'Type of the question',
    enum: AssessmentQuestionType,
    example: AssessmentQuestionType.MCQ_SINGLE,
    enumName: 'AssessmentQuestionType',
  })
  questionType!: AssessmentQuestionType;

  @ApiProperty({
    description: 'Question text/prompt',
    example: 'Which keyword is used for block-scoped variables in JavaScript?',
  })
  questionText!: string;

  @ApiPropertyOptional({
    description: 'Question-specific data',
    type: Object,
    nullable: true,
  })
  questionData?: QuestionData | null;

  @ApiPropertyOptional({
    description: 'Points awarded for correct answer',
    example: 10,
    nullable: true,
  })
  points?: number | null;

  @ApiProperty({
    description: 'Difficulty level',
    enum: AssessmentQuestionDifficulty,
    example: AssessmentQuestionDifficulty.MEDIUM,
    enumName: 'AssessmentQuestionDifficulty',
  })
  difficulty!: AssessmentQuestionDifficulty;

  @ApiPropertyOptional({
    description: 'Order/position in assessment',
    example: 1,
    nullable: true,
  })
  order?: number | null;

  @ApiPropertyOptional({
    description: 'Time limit in seconds',
    example: 180,
    nullable: true,
  })
  timeLimit?: number | null;

  @ApiPropertyOptional({
    description: 'Skill tags',
    type: [String],
    nullable: true,
  })
  skillTags?: string[] | null;

  @ApiProperty({
    description: 'Whether answering this question is required',
    example: true,
  })
  isRequired!: boolean;

  @ApiPropertyOptional({
    description: 'Additional metadata',
    type: Object,
    nullable: true,
  })
  metadata?: AssessmentQuestionMetadata | null;

  @ApiProperty({
    description: 'Question creation timestamp',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'Question last update timestamp',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  updatedAt!: Date;
}

/**
 * Create Question Response DTO
 *
 * Response returned after successfully creating question(s).
 * For single question: returns the question data
 * For multiple questions: returns array of question data with counts
 */
export class CreateQuestionResponseDto {
  @ApiPropertyOptional({
    description: 'Single question data (when creating one question)',
    type: QuestionResponseDto,
  })
  question?: QuestionResponseDto;

  @ApiPropertyOptional({
    description: 'Array of questions (when creating multiple questions)',
    type: [QuestionResponseDto],
  })
  questions?: QuestionResponseDto[];

  @ApiPropertyOptional({
    description: 'Number of questions created (for bulk creation)',
    example: 3,
  })
  count?: number;
}

/**
 * Update Question DTO
 *
 * DTO for updating an existing assessment question with partial validation.
 * All fields are optional - only provided fields will be updated.
 *
 * Business Rules:
 * - Only admin or question creator can update
 * - Question type cannot be changed (would invalidate question data)
 * - If order is changed, it must be unique within assessment
 * - Question data must match existing question type
 * - MCQ questions must maintain at least 2 options
 *
 * @example Partial Update
 * ```json
 * {
 *   "questionText": "Updated question text",
 *   "points": 15,
 *   "difficulty": "hard"
 * }
 * ```
 */
export class UpdateQuestionDto {
  @ApiPropertyOptional({
    description: 'Updated question text/prompt',
    example: 'Which keyword is used for block-scoped variables in JavaScript?',
    minLength: 1,
    maxLength: 10000,
  })
  @IsOptional()
  @IsString({ message: 'Question text must be a string' })
  @MinLength(1, { message: 'Question text cannot be empty' })
  @MaxLength(10000, {
    message: 'Question text must not exceed 10000 characters',
  })
  questionText?: string;

  @ApiPropertyOptional({
    description:
      'Updated question-specific data (structure must match existing question type). ' +
      'For MCQ: options and correct answers. ' +
      'For Code: language, starter code, test cases. ' +
      'For AI Interview: prompt and evaluation criteria.',
    oneOf: [
      { $ref: '#/components/schemas/MCQQuestionDataDto' },
      { $ref: '#/components/schemas/CodeQuestionDataDto' },
      { $ref: '#/components/schemas/AIInterviewQuestionDataDto' },
    ],
  })
  @IsOptional()
  @IsObject({ message: 'Question data must be an object' })
  questionData?: QuestionData;

  @ApiPropertyOptional({
    description: 'Updated points awarded for correct answer',
    example: 15,
    minimum: 0,
    maximum: 1000,
  })
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Points must be a number with max 2 decimal places' },
  )
  @Min(0, { message: 'Points must be at least 0' })
  @Max(1000, { message: 'Points must not exceed 1000' })
  @ValidateIf((o) => o.points !== null && o.points !== undefined)
  points?: number | null;

  @ApiPropertyOptional({
    description: 'Updated difficulty level',
    enum: AssessmentQuestionDifficulty,
    example: AssessmentQuestionDifficulty.HARD,
    enumName: 'AssessmentQuestionDifficulty',
  })
  @IsOptional()
  @IsEnum(AssessmentQuestionDifficulty, {
    message: `Difficulty must be one of: ${Object.values(AssessmentQuestionDifficulty).join(', ')}`,
  })
  difficulty?: AssessmentQuestionDifficulty;

  @ApiPropertyOptional({
    description:
      'Updated order/position in assessment (must be unique within assessment). ' +
      'Set to null to remove ordering.',
    example: 5,
    minimum: 1,
    maximum: 10000,
    nullable: true,
  })
  @IsOptional()
  @IsInt({ message: 'Order must be an integer' })
  @Min(1, { message: 'Order must be at least 1' })
  @Max(10000, { message: 'Order must not exceed 10000' })
  @ValidateIf((o) => o.order !== null && o.order !== undefined)
  order?: number | null;

  @ApiPropertyOptional({
    description: 'Updated time limit in seconds (null for no limit)',
    example: 240,
    minimum: 10,
    maximum: 7200,
    nullable: true,
  })
  @IsOptional()
  @IsInt({ message: 'Time limit must be an integer' })
  @Min(10, { message: 'Time limit must be at least 10 seconds' })
  @Max(7200, { message: 'Time limit must not exceed 7200 seconds (2 hours)' })
  @ValidateIf((o) => o.timeLimit !== null && o.timeLimit !== undefined)
  timeLimit?: number | null;

  @ApiPropertyOptional({
    description: 'Updated skill tags for categorizing the question',
    type: [String],
    example: ['javascript', 'es6', 'scope'],
    isArray: true,
    maxItems: 20,
    nullable: true,
  })
  @IsOptional()
  @IsArray({ message: 'Skill tags must be an array' })
  @IsString({ each: true, message: 'Each skill tag must be a string' })
  @MinLength(1, { each: true, message: 'Skill tags cannot be empty' })
  @MaxLength(50, {
    each: true,
    message: 'Each skill tag must not exceed 50 characters',
  })
  @ArrayMaxSize(20, { message: 'Cannot have more than 20 skill tags' })
  @ValidateIf((o) => o.skillTags !== null && o.skillTags !== undefined)
  skillTags?: string[] | null;

  @ApiPropertyOptional({
    description: 'Updated required status',
    example: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isRequired must be a boolean' })
  @Type(() => Boolean)
  isRequired?: boolean;

  @ApiPropertyOptional({
    description: 'Updated metadata (tags, source, version, etc.)',
    type: QuestionMetadataDto,
    nullable: true,
  })
  @IsOptional()
  @IsObject({ message: 'Metadata must be an object' })
  @ValidateNested()
  @Type(() => QuestionMetadataDto)
  @ValidateIf((o) => o.metadata !== null && o.metadata !== undefined)
  metadata?: QuestionMetadataDto | null;
}

/**
 * Delete Question Response DTO
 *
 * Response returned after successfully deleting a question.
 * Includes confirmation message and deletion timestamp.
 */
export class DeleteQuestionResponseDto {
  @ApiProperty({
    description: 'ID of the deleted question',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({
    description: 'Success message',
    example: 'Question deleted successfully',
  })
  message!: string;

  @ApiProperty({
    description: 'Deletion timestamp',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  deletedAt!: Date;
}

/**
 * Question export format enum
 *
 * Enumerates supported export formats for question downloads.
 */
export enum QuestionExportFormat {
  CSV = 'csv',
  JSON = 'json',
  PDF = 'pdf',
}

/**
 * Export Questions Query DTO
 *
 * Controls export behaviour and output format when downloading questions.
 */
export class ExportQuestionsQueryDto {
  @ApiProperty({
    description: 'Desired export format',
    enum: QuestionExportFormat,
    example: QuestionExportFormat.CSV,
  })
  @IsEnum(QuestionExportFormat, {
    message: `format must be one of: ${Object.values(QuestionExportFormat).join(', ')}`,
  })
  format!: QuestionExportFormat;

  @ApiPropertyOptional({
    description:
      'Filter questions by assessment. When omitted, exports all questions the caller can access.',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4', { message: 'assessmentId must be a valid UUID v4' })
  assessmentId?: string;

  @ApiPropertyOptional({
    description:
      'Include metadata payload (skill tags, custom metadata) for each question. Enable for richer exports.',
    example: true,
    default: true,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean({ message: 'includeMetadata must be a boolean value' })
  includeMetadata?: boolean = true;

  @ApiPropertyOptional({
    description:
      'Include correct answers for MCQ questions. Restricted to administrators and assessment owners.',
    example: false,
    default: false,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean({ message: 'includeCorrectAnswers must be a boolean value' })
  includeCorrectAnswers?: boolean = false;

  @ApiPropertyOptional({
    description:
      'Optional prefix for the exported file name. Only alphanumeric characters, dots, hyphens, and underscores are allowed.',
    example: 'frontend-quiz',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'filenamePrefix must be a string' })
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message:
      'filenamePrefix may only contain letters, numbers, hyphen, underscore, and period characters',
  })
  @MaxLength(100, {
    message: 'filenamePrefix must not exceed 100 characters',
  })
  filenamePrefix?: string;
}
