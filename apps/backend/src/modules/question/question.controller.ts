import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  Version,
  UsePipes,
  ValidationPipe,
  Logger,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiInternalServerErrorResponse,
  ApiTooManyRequestsResponse,
  ApiExtraModels,
  ApiProduces,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@acme/database';
import { ResponseHandler } from '../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../common/dto/response.handler.js';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.interface.js';
import { QuestionService } from './question.service.js';
import {
  CreateQuestionDto,
  CreateQuestionResponseDto,
  UpdateQuestionDto,
  QuestionResponseDto,
  DeleteQuestionResponseDto,
  MCQQuestionDataDto,
  CodeQuestionDataDto,
  AIInterviewQuestionDataDto,
  ExportQuestionsQueryDto,
} from './dto/question.dto.js';

/**
 * Question Controller
 *
 * Production-ready controller for assessment question management with comprehensive
 * error handling, validation, and security.
 *
 * Features:
 * - JWT authentication and authorization
 * - Comprehensive error handling
 * - Input validation and sanitization
 * - Rate limiting
 * - Logging and monitoring
 * - API documentation
 * - Transaction safety
 *
 * @controller questions
 * @version v1
 */
@Controller('questions')
@ApiTags('Assessment Questions')
@ApiExtraModels(
  MCQQuestionDataDto,
  CodeQuestionDataDto,
  AIInterviewQuestionDataDto,
)
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
    transformOptions: {
      enableImplicitConversion: true,
    },
  }),
)
export class QuestionController {
  private readonly logger = new Logger(QuestionController.name);

  constructor(private readonly questionService: QuestionService) {}

  /**
   * Create assessment question(s)
   *
   * Creates one or more questions for an assessment with comprehensive validation,
   * authorization checks, and type-specific data validation. All operations are
   * performed within a database transaction to ensure data integrity.
   *
   * Supports both single and bulk creation:
   * - Single: Provide question fields directly
   * - Bulk: Provide `questions` array (up to 50 questions)
   *
   * Business Rules:
   * - Only admin and member users can create questions (students are blocked)
   * - Members can only add questions to assessments they created
   * - Admins can add questions to any assessment
   * - Question data must match question type
   * - MCQ questions must have at least 2 options
   * - Order must be unique within assessment if provided
   * - For bulk: all questions created in single transaction (all or nothing)
   *
   * Rate Limiting:
   * - 30 requests per minute per user
   * - Allows frequent question creation while preventing abuse
   *
   * @route POST /api/v1/questions
   * @auth JWT Required
   * @param createDto - Question creation data (single or bulk)
   * @param user - Authenticated user (from JWT)
   * @returns Created question(s) with all fields populated
   * @throws {BadRequestException} If validation fails or data is invalid
   * @throws {ForbiddenException} If user doesn't have access to assessment
   * @throws {NotFoundException} If assessment doesn't exist
   * @throws {ConflictException} If order is already taken
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example Single Question
   * ```json
   * POST /api/v1/questions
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
   * POST /api/v1/questions
   * {
   *   "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
   *   "questions": [
   *     { "questionType": "mcq_single", "questionText": "...", ... },
   *     { "questionType": "short_answer", "questionText": "...", ... }
   *   ]
   * }
   * ```
   */
  @Post()
  @Version('1')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can create questions
  @Throttle({ default: { limit: 30, ttl: 60000 } }) // 30 requests per minute
  @ApiOperation({
    summary: 'Create assessment question(s) - Single or Bulk',
    description:
      'Creates one or more questions for an assessment with comprehensive validation, ' +
      'authorization checks, and type-specific data validation. All operations are ' +
      'performed within a database transaction to ensure data integrity.\n\n' +
      '**Modes:**\n' +
      '- **Single**: Provide question fields directly in the request body\n' +
      '- **Bulk**: Provide `questions` array (up to 50 questions)\n' +
      '- Bulk operations are atomic - all questions succeed or all fail\n\n' +
      '**Authorization:**\n' +
      '- Only administrators and members can create questions\n' +
      '- Students are NOT allowed to create questions\n' +
      '- Members can only add questions to assessments they created\n' +
      '- Administrators can add questions to any assessment\n\n' +
      '**Supported Question Types:**\n' +
      '- **mcq_single**: Single choice multiple choice question\n' +
      '- **mcq_multiple**: Multiple choice question (multiple correct answers)\n' +
      '- **short_answer**: Short text answer question\n' +
      '- **long_answer**: Long text answer question\n' +
      '- **code**: Coding problem with test cases\n' +
      '- **ai_interview**: AI-evaluated interview question\n\n' +
      '**Business Rules:**\n' +
      '- MCQ questions must have at least 2 options and at most 10\n' +
      '- Single choice MCQ can only have one correct answer\n' +
      '- Order must be unique within assessment if provided\n' +
      '- Points must be non-negative (0-1000)\n' +
      '- Time limit must be positive if provided (10-7200 seconds)\n' +
      '- Skill tags are automatically normalized (lowercased, deduped)\n\n' +
      '**Rate Limiting:**\n' +
      '- 30 requests per minute per user\n' +
      '- Allows frequent question creation while preventing abuse',
  })
  @ApiBody({
    type: CreateQuestionDto,
    description: 'Question creation data (single or bulk)',
    examples: {
      'Single - MCQ Question': {
        value: {
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          questionType: 'mcq_single',
          questionText:
            'Which keyword is used for block-scoped variables in JavaScript?',
          questionData: {
            options: [
              { id: 'opt-1', text: 'var', isCorrect: false },
              { id: 'opt-2', text: 'let', isCorrect: true },
              { id: 'opt-3', text: 'const', isCorrect: false },
              { id: 'opt-4', text: 'function', isCorrect: false },
            ],
            correctAnswers: ['opt-2'],
            explanation:
              'let is used for block-scoped variables that can be reassigned.',
          },
          points: 10,
          difficulty: 'easy',
          order: 1,
          timeLimit: 60,
          skillTags: ['javascript', 'variables', 'scope'],
          isRequired: true,
        },
      },
      'Single - Short Answer': {
        value: {
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          questionType: 'short_answer',
          questionText: 'What is the time complexity of binary search?',
          points: 5,
          difficulty: 'easy',
          order: 3,
          timeLimit: 120,
          skillTags: ['algorithms', 'complexity'],
        },
      },
      'Bulk - Multiple Questions': {
        value: {
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          questions: [
            {
              questionType: 'mcq_single',
              questionText: 'What is JavaScript?',
              questionData: {
                options: [
                  {
                    id: 'opt-1',
                    text: 'A programming language',
                    isCorrect: true,
                  },
                  { id: 'opt-2', text: 'A database', isCorrect: false },
                ],
                correctAnswers: ['opt-1'],
              },
              points: 10,
              difficulty: 'easy',
              order: 1,
            },
            {
              questionType: 'short_answer',
              questionText: 'Explain JavaScript closures',
              points: 15,
              difficulty: 'medium',
              order: 2,
            },
            {
              questionType: 'code',
              questionText: 'Write a function to reverse a string',
              questionData: {
                language: 'javascript',
                starterCode:
                  'function reverseString(str) {\n  // Your code here\n}',
                testCases: [
                  {
                    input: '"hello"',
                    expectedOutput: '"olleh"',
                    isHidden: false,
                  },
                ],
              },
              points: 25,
              difficulty: 'medium',
              order: 3,
            },
          ],
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Question(s) created successfully',
    type: CreateQuestionResponseDto,
    schema: {
      oneOf: [
        {
          title: 'Single Question Response',
          example: {
            success: true,
            statusCode: 201,
            message: 'Question created successfully',
            data: {
              question: {
                id: '650e8400-e29b-41d4-a716-446655440000',
                assessmentId: '550e8400-e29b-41d4-a716-446655440000',
                questionType: 'mcq_single',
                questionText: 'What is JavaScript?',
                questionData: {
                  options: [
                    {
                      id: 'opt-1',
                      text: 'A programming language',
                      isCorrect: true,
                    },
                    { id: 'opt-2', text: 'A database', isCorrect: false },
                  ],
                },
                points: 10,
                difficulty: 'easy',
                order: 1,
                createdAt: '2024-01-15T10:30:00.000Z',
                updatedAt: '2024-01-15T10:30:00.000Z',
              },
            },
            metadata: {
              timestamp: '2024-01-15T10:30:00.000Z',
              path: '/api/v1/questions',
            },
          },
        },
        {
          title: 'Multiple Questions Response',
          example: {
            success: true,
            statusCode: 201,
            message: '3 questions created successfully',
            data: {
              questions: [
                {
                  id: '650e8400-e29b-41d4-a716-446655440001',
                  assessmentId: '550e8400-e29b-41d4-a716-446655440000',
                  questionType: 'mcq_single',
                  questionText: 'What is JavaScript?',
                  points: 10,
                  difficulty: 'easy',
                  order: 1,
                  createdAt: '2024-01-15T10:30:00.000Z',
                },
                {
                  id: '650e8400-e29b-41d4-a716-446655440002',
                  assessmentId: '550e8400-e29b-41d4-a716-446655440000',
                  questionType: 'short_answer',
                  questionText: 'Explain closures',
                  points: 15,
                  difficulty: 'medium',
                  order: 2,
                  createdAt: '2024-01-15T10:30:01.000Z',
                },
              ],
              count: 3,
            },
            metadata: {
              timestamp: '2024-01-15T10:30:01.000Z',
              path: '/api/v1/questions',
            },
          },
        },
      ],
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Validation failed or invalid data',
    schema: {
      examples: {
        'Invalid Assessment ID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid assessment ID format. Must be a valid UUID.',
          },
        },
        'Missing Required Field': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Question text is required',
          },
        },
        'Invalid Question Type': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Question type must be one of: mcq_single, mcq_multiple, short_answer, long_answer, code, ai_interview',
          },
        },
        'MCQ Missing Options': {
          value: {
            success: false,
            statusCode: 400,
            message: 'MCQ questions must have questionData with options',
          },
        },
        'MCQ Too Few Options': {
          value: {
            success: false,
            statusCode: 400,
            message: 'MCQ questions must have at least 2 options',
          },
        },
        'Invalid Points': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Points must be at least 0',
          },
        },
        'Invalid Time Limit': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Time limit must be at least 10 seconds',
          },
        },
        'Bulk - Too Many Questions': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Cannot create more than 50 questions at once',
          },
        },
        'Bulk - Validation Errors': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Validation failed for 2 question(s):\nQuestion 1: MCQ questions must have at least 2 options\nQuestion 3: Question text is required',
          },
        },
        'Bulk - Duplicate Orders': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Duplicate orders found in request: 1, 3. Each question must have a unique order.',
          },
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
      },
    },
  })
  @ApiForbiddenResponse({
    description:
      'Forbidden - User does not have permission to create questions for this assessment',
    schema: {
      examples: {
        'Student Attempting to Create': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'Students are not allowed to create questions. Only administrators and members can create questions.',
          },
        },
        'Member Without Assessment Access': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to add questions to this assessment. You can only add questions to assessments you created.',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Assessment does not exist',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Assessment with ID 550e8400-e29b-41d4-a716-446655440000 not found',
      },
    },
  })
  @ApiConflictResponse({
    description: 'Conflict - Order is already taken',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Order 1 is already taken by another question in this assessment. Please use a different order or leave it empty for auto-ordering.',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Unexpected error occurred',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while creating the question. Please try again later.',
      },
    },
  })
  @ApiTooManyRequestsResponse({
    description: 'Too Many Requests - Rate limit exceeded',
    schema: {
      example: {
        success: false,
        statusCode: 429,
        message: 'Too many requests from your account. Please try again later.',
      },
    },
  })
  async createQuestion(
    @Body() createDto: CreateQuestionDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<CreateQuestionResponseDto>> {
    const startTime = Date.now();
    const isBulk = createDto.questions && createDto.questions.length > 0;
    const questionCount = isBulk ? (createDto.questions?.length ?? 1) : 1;

    this.logger.log(
      `[POST /] User ${user.sub} (${user.email}, role: ${user.role}) creating ${questionCount} question(s) for assessment ${createDto.assessmentId}`,
    );

    try {
      // Validate request body
      if (!createDto || Object.keys(createDto).length === 0) {
        this.logger.warn('[POST /] Empty request body');
        throw new BadRequestException('Request body is required');
      }

      // Create question(s)
      const result = await this.questionService.createQuestion(createDto, user);

      const duration = Date.now() - startTime;
      const message = isBulk
        ? `${result.count} question${result.count === 1 ? '' : 's'} created successfully`
        : 'Question created successfully';

      this.logger.log(
        `[POST /] ${message} in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(result, {
        message,
        statusCode: HttpStatus.CREATED,
        metadata: {
          path: '/api/v1/questions',
        },
      });
    } catch (error: unknown) {
      // Re-throw known exceptions (they will be handled by global exception filter)
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[POST /] Failed to create question(s): ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while creating question(s). Please try again later.',
      );
    }
  }

  /**
   * Update an existing assessment question
   *
   * Updates a question with comprehensive validation, authorization checks,
   * and type-specific data validation. All operations are performed within a
   * database transaction to ensure data integrity.
   *
   * Supports partial updates - only provided fields will be updated.
   *
   * Business Rules:
   * - Only admin and member users can update questions (students are blocked)
   * - Members can only update questions in assessments they created
   * - Admins can update questions in any assessment
   * - Question type cannot be changed (would invalidate question data)
   * - If question data is updated, it must match existing question type
   * - If order is changed, it must be unique within assessment
   *
   * Rate Limiting:
   * - 30 requests per minute per user
   *
   * @route PATCH /api/v1/questions/:id
   * @auth JWT Required
   * @param id - Question UUID
   * @param updateDto - Question update data (partial)
   * @param user - Authenticated user (from JWT)
   * @returns Updated question with all fields populated
   * @throws {BadRequestException} If validation fails or data is invalid
   * @throws {ForbiddenException} If user doesn't have access to assessment
   * @throws {NotFoundException} If question or assessment doesn't exist
   * @throws {ConflictException} If order is already taken
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example Update Points and Difficulty
   * ```json
   * PATCH /api/v1/questions/650e8400-e29b-41d4-a716-446655440000
   * {
   *   "points": 15,
   *   "difficulty": "hard"
   * }
   * ```
   */
  @Patch(':id')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can update questions
  @Throttle({ default: { limit: 30, ttl: 60000 } }) // 30 requests per minute
  @ApiOperation({
    summary: 'Update an existing assessment question',
    description:
      'Updates a question with comprehensive validation, authorization checks, ' +
      'and type-specific data validation. All operations are performed within a ' +
      'database transaction to ensure data integrity.\n\n' +
      '**Partial Updates:**\n' +
      '- Only fields provided in the request body will be updated\n' +
      '- All other fields remain unchanged\n' +
      '- Question type cannot be changed\n\n' +
      '**Authorization:**\n' +
      '- Only administrators and members can update questions\n' +
      '- Students are NOT allowed to update questions\n' +
      '- Members can only update questions in assessments they created\n' +
      '- Administrators can update questions in any assessment\n\n' +
      '**Business Rules:**\n' +
      '- Question type cannot be changed (would invalidate question data)\n' +
      '- If question data is updated, it must match existing question type\n' +
      '- MCQ questions must maintain at least 2 options\n' +
      '- If order is changed, it must be unique within assessment\n' +
      '- Points must be non-negative (0-1000)\n' +
      '- Time limit must be positive if provided (10-7200 seconds)\n\n' +
      '**Rate Limiting:**\n' +
      '- 30 requests per minute per user\n' +
      '- Same limit as create operations',
  })
  @ApiBody({
    type: UpdateQuestionDto,
    description: 'Question update data (partial)',
    examples: {
      'Update Points and Difficulty': {
        value: {
          points: 15,
          difficulty: 'hard',
        },
      },
      'Update Question Text': {
        value: {
          questionText:
            'Updated: Which keyword is used for block-scoped variables in JavaScript?',
        },
      },
      'Update MCQ Options': {
        value: {
          questionData: {
            options: [
              { id: 'opt-1', text: 'var', isCorrect: false },
              { id: 'opt-2', text: 'let', isCorrect: true },
              { id: 'opt-3', text: 'const', isCorrect: false },
              { id: 'opt-4', text: 'function', isCorrect: false },
            ],
            correctAnswers: ['opt-2'],
          },
        },
      },
      'Update Order and Time Limit': {
        value: {
          order: 5,
          timeLimit: 240,
        },
      },
      'Update Skill Tags': {
        value: {
          skillTags: ['javascript', 'es6', 'scope', 'variables'],
        },
      },
      'Mark as Required': {
        value: {
          isRequired: true,
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Question updated successfully',
    type: QuestionResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Question updated successfully',
        data: {
          id: '650e8400-e29b-41d4-a716-446655440000',
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          questionType: 'mcq_single',
          questionText:
            'Updated: Which keyword is used for block-scoped variables in JavaScript?',
          questionData: {
            options: [
              { id: 'opt-1', text: 'var', isCorrect: false },
              { id: 'opt-2', text: 'let', isCorrect: true },
              { id: 'opt-3', text: 'const', isCorrect: false },
            ],
            correctAnswers: ['opt-2'],
          },
          points: 15,
          difficulty: 'hard',
          order: 1,
          timeLimit: 60,
          skillTags: ['javascript', 'variables', 'scope'],
          isRequired: true,
          metadata: {},
          createdAt: '2024-01-15T10:30:00.000Z',
          updatedAt: '2024-01-15T11:45:00.000Z',
        },
        metadata: {
          timestamp: '2024-01-15T11:45:00.000Z',
          path: '/api/v1/questions/650e8400-e29b-41d4-a716-446655440000',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Validation failed or invalid data',
    schema: {
      examples: {
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid question ID format. Must be a valid UUID.',
          },
        },
        'Empty Update': {
          value: {
            success: false,
            statusCode: 400,
            message: 'At least one field must be provided for update',
          },
        },
        'Invalid Points': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Points must be at least 0',
          },
        },
        'MCQ Validation Error': {
          value: {
            success: false,
            statusCode: 400,
            message: 'MCQ questions must have at least 2 options',
          },
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
      },
    },
  })
  @ApiForbiddenResponse({
    description:
      'Forbidden - User does not have permission to update this question',
    schema: {
      examples: {
        'Student Attempting to Update': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'Students are not allowed to update questions. Only administrators and members can update questions.',
          },
        },
        'Member Without Assessment Access': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to update questions in this assessment. You can only update questions in assessments you created.',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Question or assessment does not exist',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Question with ID 650e8400-e29b-41d4-a716-446655440000 not found',
      },
    },
  })
  @ApiConflictResponse({
    description: 'Conflict - Order is already taken by another question',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Order 5 is already taken by another question in this assessment. Please use a different order or leave it empty.',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Unexpected error occurred',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while updating the question. Please try again later.',
      },
    },
  })
  @ApiTooManyRequestsResponse({
    description: 'Too Many Requests - Rate limit exceeded',
    schema: {
      example: {
        success: false,
        statusCode: 429,
        message: 'Too many requests from your account. Please try again later.',
      },
    },
  })
  async updateQuestion(
    @Param('id') id: string,
    @Body() updateDto: UpdateQuestionDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<QuestionResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[PATCH /:id] User ${user.sub} (${user.email}, role: ${user.role}) updating question ${id}`,
    );
    this.logger.debug(`[PATCH /:id] Update data: ${JSON.stringify(updateDto)}`);

    try {
      // Validate request body
      if (!updateDto || Object.keys(updateDto).length === 0) {
        this.logger.warn('[PATCH /:id] Empty update data');
        throw new BadRequestException(
          'At least one field must be provided for update',
        );
      }

      // Update question
      const question = await this.questionService.updateQuestion(
        id,
        updateDto,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[PATCH /:id] Question ${id} updated successfully in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(question, {
        message: 'Question updated successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/questions/${id}`,
        },
      });
    } catch (error: unknown) {
      // Re-throw known exceptions (they will be handled by global exception filter)
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[PATCH /:id] Failed to update question: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while updating the question. Please try again later.',
      );
    }
  }

  /**
   * Delete assessment question
   *
   * Deletes a question with comprehensive safety checks and validation.
   * This is a destructive operation with multiple safeguards to prevent
   * data integrity issues.
   *
   * Business Rules:
   * - Only admin and member users can delete questions (students are blocked)
   * - Members can only delete questions from assessments they created
   * - Admins can delete questions from any assessment
   * - Cannot delete questions if assessment has active/completed attempts
   * - Cannot delete questions that have student responses
   * - Deletion is permanent (hard delete)
   * - Assessment's totalQuestions count is automatically updated
   *
   * Safety Features:
   * - Validates question exists before deletion
   * - Checks for active assessment attempts
   * - Checks for existing student responses
   * - Authorization validation
   * - Transaction-based deletion
   * - Cache invalidation
   * - Comprehensive audit logging
   *
   * Rate Limiting:
   * - 20 requests per minute per user
   * - Slightly lower than other operations due to destructive nature
   *
   * Performance:
   * - Typical response time: < 200ms
   * - Includes authorization, validation, and transaction commit
   *
   * @route DELETE /api/v1/questions/:id
   * @auth JWT Required
   * @param id - UUID of the question to delete
   * @param user - Authenticated user (from JWT)
   * @returns Success confirmation with deletion timestamp
   * @throws {BadRequestException} If question ID is invalid
   * @throws {ForbiddenException} If user doesn't have permission
   * @throws {NotFoundException} If question doesn't exist
   * @throws {ConflictException} If question cannot be deleted (has attempts/responses)
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```bash
   * DELETE /api/v1/questions/550e8400-e29b-41d4-a716-446655440000
   * Authorization: Bearer <jwt_token>
   * ```
   */
  @Delete(':id')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary: 'Delete an assessment question',
    description:
      'Permanently deletes a question with comprehensive safety checks. ' +
      'Cannot delete questions from assessments with active attempts or questions with student responses. ' +
      'Requires admin role or assessment ownership. ' +
      'Updates assessment totalQuestions count automatically.',
  })
  @ApiCreatedResponse({
    description: 'Question deleted successfully',
    type: DeleteQuestionResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/questions/550e8400-e29b-41d4-a716-446655440000',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          message: 'Question deleted successfully',
          deletedAt: '2024-01-15T10:30:00.000Z',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid question ID',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid question ID. Please provide a valid UUID.',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/questions/invalid-id',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Unauthorized',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/questions/550e8400-e29b-41d4-a716-446655440000',
      },
    },
  })
  @ApiForbiddenResponse({
    description:
      'Forbidden - User does not have permission to delete this question',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'You do not have permission to delete this question',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/questions/550e8400-e29b-41d4-a716-446655440000',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Question does not exist',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Question with ID 550e8400-e29b-41d4-a716-446655440000 not found',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/questions/550e8400-e29b-41d4-a716-446655440000',
      },
    },
  })
  @ApiConflictResponse({
    description:
      'Conflict - Question cannot be deleted due to dependencies (attempts or responses)',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Cannot delete this question because the assessment has active or completed attempts. ' +
          'Deleting questions would invalidate existing assessment results.',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/questions/550e8400-e29b-41d4-a716-446655440000',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Unexpected error occurred',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while deleting the question. Please try again later.',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/questions/550e8400-e29b-41d4-a716-446655440000',
      },
    },
  })
  @ApiTooManyRequestsResponse({
    description: 'Too Many Requests - Rate limit exceeded',
    schema: {
      example: {
        success: false,
        statusCode: 429,
        message: 'Too many requests from your account. Please try again later.',
      },
    },
  })
  async deleteQuestion(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<DeleteQuestionResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[DELETE /:id] User ${user.sub} (${user.email}, role: ${user.role}) requesting to delete question ${id}`,
    );

    try {
      // Validate question ID
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        this.logger.warn('[DELETE /:id] Invalid question ID provided');
        throw new BadRequestException(
          'Invalid question ID. Please provide a valid UUID.',
        );
      }

      // Delete question
      const result = await this.questionService.deleteQuestion(id, user);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[DELETE /:id] Question ${id} deleted successfully in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(result, {
        message: 'Question deleted successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/questions/${id}`,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      // Re-throw known exceptions (they will be handled by global exception filter)
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[DELETE /:id] Failed to delete question: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while deleting the question. Please try again later.',
      );
    }
  }

  /**
   * Export assessment questions
   *
   * Generates a downloadable export of assessment questions in CSV, JSON, or PDF format.
   * Administrators can export all questions, while members are limited to assessments
   * they created. Each export is streamed directly to the client with appropriate
   * cache-control headers to prevent sensitive data from being cached.
   *
   * Business Rules:
   * - Only admin and member roles are permitted to export questions
   * - Members can only export questions from assessments they own
   * - Optional assessment filter narrows results to a single assessment
   * - Correct answers are only included when explicitly requested
   *
   * @route GET /api/v1/questions/export
   * @auth JWT Required
   * @param query - Export options (format, filters, feature flags)
   * @param user - Authenticated user (from JWT)
   * @returns File download containing serialized question data
   * @throws {BadRequestException} If query parameters are invalid
   * @throws {ForbiddenException} If user lacks permission to export requested data
   * @throws {NotFoundException} If no questions match the filter criteria
   * @throws {InternalServerErrorException} For unexpected errors
   */
  @Get('export')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Export assessment questions',
    description:
      'Downloads assessment questions in CSV, JSON, or PDF format. Administrators can export all questions, while members are limited to assessments they created.',
  })
  @ApiProduces('text/csv', 'application/json', 'application/pdf')
  @ApiOkResponse({
    description: 'Questions exported successfully.',
    content: {
      'text/csv': { schema: { type: 'string', format: 'binary' } },
      'application/json': { schema: { type: 'string', format: 'binary' } },
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid export parameters',
  })
  @ApiForbiddenResponse({
    description:
      'Forbidden - User does not have permission to export questions',
  })
  @ApiNotFoundResponse({
    description: 'Not Found - No questions matched the export criteria',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Failed to export questions',
  })
  async exportQuestions(
    @CurrentUser() user: JwtPayload,
    @Query() query: ExportQuestionsQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const exportResult = await this.questionService.exportQuestions(
      query,
      user,
    );

    res.setHeader('Content-Type', exportResult.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${exportResult.filename}"`,
    );
    res.setHeader('Content-Length', exportResult.content.length.toString());
    res.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    res.send(exportResult.content);
  }

  /**
   * Get single assessment question details
   *
   * Retrieves the complete details of a specific assessment question. Provides
   * full question data for administrators and members, including question type,
   * metadata, and grading configuration.
   *
   * Business Rules:
   * - Only admin and member users can retrieve question details
   * - Members can only view questions from assessments they created
   *
   * Rate Limiting:
   * - 100 requests per minute per user
   *
   * @route GET /api/v1/questions/:id
   * @auth JWT Required
   * @param id - Question UUID
   * @param user - Authenticated user (from JWT)
   * @returns Question details with full metadata
   * @throws {BadRequestException} If question ID format is invalid
   * @throws {ForbiddenException} If user doesn't have permission
   * @throws {NotFoundException} If question does not exist
   * @throws {InternalServerErrorException} For unexpected errors
   */
  @Get(':id')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Throttle({ default: { limit: 100, ttl: 60000 } })
  @ApiOperation({
    summary: 'Get single assessment question details',
    description:
      'Retrieves full details for a specific assessment question, including question text, type-specific configuration, grading metadata, and timestamps. Only administrators and authorized members can access this endpoint.',
  })
  @ApiOkResponse({
    description: 'Question retrieved successfully',
    type: QuestionResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Question retrieved successfully',
        data: {
          id: '650e8400-e29b-41d4-a716-446655440000',
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          questionType: 'mcq_single',
          questionText:
            'Which keyword is used for block-scoped variables in JavaScript?',
          questionData: {
            options: [
              { id: 'opt-1', text: 'var', isCorrect: false },
              { id: 'opt-2', text: 'let', isCorrect: true },
              { id: 'opt-3', text: 'const', isCorrect: false },
            ],
            correctAnswers: ['opt-2'],
            explanation:
              'let declares block-scoped variables that can be reassigned.',
          },
          points: 10,
          difficulty: 'medium',
          order: 1,
          timeLimit: 60,
          skillTags: ['javascript', 'variables', 'scope'],
          isRequired: true,
          metadata: {
            source: 'internal',
            version: '1.0.0',
          },
          createdAt: '2024-01-15T10:30:00.000Z',
          updatedAt: '2024-01-16T08:45:00.000Z',
        },
        metadata: {
          timestamp: '2024-01-16T08:45:00.000Z',
          path: '/api/v1/questions/650e8400-e29b-41d4-a716-446655440000',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid question ID',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid question ID format. Must be a valid UUID.',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
      },
    },
  })
  @ApiForbiddenResponse({
    description:
      'Forbidden - User does not have permission to view this question',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message:
          'You do not have permission to view this question. You can only view questions in assessments you created.',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Question does not exist',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Question with ID 650e8400-e29b-41d4-a716-446655440000 not found',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Unexpected error occurred',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while retrieving the question. Please try again later.',
      },
    },
  })
  @ApiTooManyRequestsResponse({
    description: 'Too Many Requests - Rate limit exceeded',
    schema: {
      example: {
        success: false,
        statusCode: 429,
        message: 'Too many requests from your account. Please try again later.',
      },
    },
  })
  async getQuestionById(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<QuestionResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[GET /:id] User ${user.sub} (${user.email}, role: ${user.role}) retrieving question ${id}`,
    );

    try {
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        this.logger.warn('[GET /:id] Question ID is required');
        throw new BadRequestException(
          'Question ID is required and must be a valid UUID.',
        );
      }

      const question = await this.questionService.getQuestionById(id, user);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[GET /:id] Question ${id} retrieved successfully in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(question, {
        message: 'Question retrieved successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/questions/${id}`,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[GET /:id] Failed to retrieve question ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving the question. Please try again later.',
      );
    }
  }
}
