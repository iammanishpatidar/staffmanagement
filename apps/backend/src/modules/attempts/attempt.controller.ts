import {
  Controller,
  Get,
  Post,
  Param,
  Body,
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
  InternalServerErrorException,
  ConflictException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiBody,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiInternalServerErrorResponse,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@acme/database';
import { ResponseHandler } from '../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../common/dto/response.handler.js';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.interface.js';
import { AttemptService } from './attempt.service.js';
import {
  GetAttemptDetailsResponseDto,
  GetAttemptQuestionResponseDto,
  SubmitAnswerRequestDto,
  SubmitAnswerResponseDto,
  SubmitAttemptResponseDto,
  GetAttemptTimeRemainingResponseDto,
  AutoSaveAttemptRequestDto,
  AutoSaveAttemptResponseDto,
  AutoGradeAttemptResponseDto,
} from './dto/attempt.dto.js';

@Controller('attempts')
@ApiTags('Assessment Attempts')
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
export class AttemptController {
  private readonly logger = new Logger(AttemptController.name);

  constructor(private readonly attemptService: AttemptService) {}

  @Get(':attemptId')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 100, ttl: 60000 } })
  @ApiOperation({
    summary: 'Get attempt details with questions and progress',
    description: `
Retrieves comprehensive details about an assessment attempt including questions, answers, progress, and time remaining.

**Key Features:**
- Returns questions in the order they were presented (preserves randomization)
- Includes all submitted answers
- Calculates progress (answered/unanswered counts, completion percentage)
- Calculates time remaining based on duration and start time
- Sanitizes question data (no correct answers for students)

**Authorization:**
- **Student**: Can only view their own attempts
- **Admin**: Can view any attempt
- **Member**: Can view attempts in their organization

**Response Includes:**
- Attempt metadata (status, timestamps, scores)
- Questions array (in presentation order)
- Submitted answers (questionId -> answer data)
- Progress information (total, answered, unanswered, completion %)
- Time remaining (seconds, minutes, formatted string, expired status)
- Assessment title and duration limit
    `,
  })
  @ApiParam({
    name: 'attemptId',
    description: 'Attempt UUID',
    type: 'string',
    format: 'uuid',
    example: '750e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Attempt details retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Attempt details retrieved successfully',
        },
        data: {
          type: 'object',
          properties: {
            attemptId: {
              type: 'string',
              example: '750e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            assessmentId: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            assessmentTitle: {
              type: 'string',
              example: 'JavaScript Fundamentals Assessment',
            },
            userId: {
              type: 'string',
              example: '123e4567-e89b-12d3-a456-426614174000',
              format: 'uuid',
            },
            attemptNumber: { type: 'number', example: 1, minimum: 1 },
            status: {
              type: 'string',
              enum: [
                'in_progress',
                'completed',
                'submitted',
                'abandoned',
                'timed_out',
              ],
              example: 'in_progress',
            },
            startedAt: {
              type: 'string',
              example: '2024-01-15T10:30:00.000Z',
              format: 'date-time',
            },
            submittedAt: {
              type: 'string',
              nullable: true,
              example: null,
              format: 'date-time',
            },
            timeSpentSeconds: {
              type: 'number',
              nullable: true,
              example: 1800,
              minimum: 0,
            },
            durationMinutes: {
              type: 'number',
              nullable: true,
              example: 60,
            },
            timeRemaining: {
              type: 'object',
              properties: {
                remainingSeconds: {
                  type: 'number',
                  nullable: true,
                  example: 2400,
                  minimum: 0,
                },
                remainingMinutes: {
                  type: 'number',
                  nullable: true,
                  example: 40,
                  minimum: 0,
                },
                isExpired: { type: 'boolean', example: false },
                formatted: {
                  type: 'string',
                  nullable: true,
                  example: '40m 0s',
                },
              },
            },
            progress: {
              type: 'object',
              properties: {
                totalQuestions: { type: 'number', example: 25, minimum: 0 },
                answeredQuestions: { type: 'number', example: 15, minimum: 0 },
                unansweredQuestions: {
                  type: 'number',
                  example: 10,
                  minimum: 0,
                },
                completionPercentage: {
                  type: 'number',
                  example: 60.0,
                  minimum: 0,
                  maximum: 100,
                },
              },
            },
            questions: {
              type: 'array',
              items: { type: 'object' },
              description: 'Array of questions in presentation order',
            },
            questionCount: { type: 'number', example: 25, minimum: 0 },
            answers: {
              type: 'object',
              description: 'Submitted answers (questionId -> answer data)',
              example: {
                '850e8400-e29b-41d4-a716-446655440000': {
                  selectedOptions: ['opt-1'],
                  textAnswer: null,
                },
              },
            },
            questionsRandomized: { type: 'boolean', example: true },
            optionsRandomized: { type: 'boolean', example: false },
            score: {
              type: 'number',
              nullable: true,
              example: null,
              minimum: 0,
              maximum: 100,
            },
            isPassed: { type: 'boolean', example: false },
            metadata: {
              type: 'object',
              nullable: true,
              description: 'Additional attempt metadata',
            },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-01-15T10:35:00.000Z' },
            path: {
              type: 'string',
              example: '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000',
            },
            duration: { type: 'string', example: '156ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Attempt details retrieved successfully',
        data: {
          attemptId: '750e8400-e29b-41d4-a716-446655440000',
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          assessmentTitle: 'JavaScript Fundamentals Assessment',
          userId: '123e4567-e89b-12d3-a456-426614174000',
          attemptNumber: 1,
          status: 'in_progress',
          startedAt: '2024-01-15T10:30:00.000Z',
          submittedAt: null,
          timeSpentSeconds: 1800,
          durationMinutes: 60,
          timeRemaining: {
            remainingSeconds: 2400,
            remainingMinutes: 40,
            isExpired: false,
            formatted: '40m 0s',
          },
          progress: {
            totalQuestions: 25,
            answeredQuestions: 15,
            unansweredQuestions: 10,
            completionPercentage: 60.0,
          },
          questions: [
            {
              id: '850e8400-e29b-41d4-a716-446655440000',
              questionType: 'mcq_single',
              questionText: 'What is JavaScript?',
              questionData: {
                options: [
                  { id: 'opt-1', text: 'A programming language' },
                  { id: 'opt-2', text: 'A markup language' },
                ],
              },
              points: 10,
              difficulty: 'medium',
              order: 1,
            },
          ],
          questionCount: 25,
          answers: {
            '850e8400-e29b-41d4-a716-446655440000': {
              selectedOptions: ['opt-1'],
              textAnswer: null,
            },
          },
          questionsRandomized: true,
          optionsRandomized: false,
          score: null,
          isPassed: false,
          metadata: {
            questionOrder: ['850e8400-e29b-41d4-a716-446655440000', '...'],
            questionsRandomized: true,
            optionsRandomized: false,
          },
        },
        metadata: {
          timestamp: '2024-01-15T10:35:00.000Z',
          path: '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000',
          duration: '156ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID format',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid attempt ID format. Please provide a valid UUID.',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Authentication required',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Unauthorized. Please provide a valid authentication token.',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'Forbidden - Insufficient permissions',
    schema: {
      examples: {
        'Student accessing other attempt': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to view this attempt. You can only view your own attempts.',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Attempt not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Attempt with ID 750e8400-e29b-41d4-a716-446655440000 not found',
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
          'An unexpected error occurred while retrieving attempt details. Please try again later.',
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
  async getAttemptDetails(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<GetAttemptDetailsResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[GET /:attemptId] User ${user.sub} (${user.email}, role: ${user.role}) retrieving attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(`[GET /:attemptId] Invalid UUID format: ${attemptId}`);
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.attemptService.getAttemptDetails(
        attemptId,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[GET /:attemptId] Retrieved attempt ${attemptId} details in ${duration}ms (${result.questionCount} questions, ${result.progress.answeredQuestions} answered)`,
      );

      return ResponseHandler.success(result, {
        message: 'Attempt details retrieved successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/attempts/${attemptId}`,
          attemptId: result.attemptId,
          status: result.status,
          progress: `${result.progress.completionPercentage}%`,
          timeRemaining: result.timeRemaining.formatted || 'unlimited',
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `[GET /:attemptId] Failed to retrieve attempt ${attemptId} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[GET /:attemptId] Unexpected error retrieving attempt ${attemptId} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving attempt details. Please try again later.',
      );
    }
  }

  @Get(':attemptId/time-remaining')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary: 'Get time remaining for a timed attempt',
    description: `
Returns the remaining time (in seconds) for a timed assessment attempt. Intended for periodic polling (e.g., every 30-60 seconds) to keep client-side timers in sync with the server.

**Use Cases:**
- Student timer countdown
- Auto-submit warning thresholds
- Monitoring overdue attempts

**Behavior:**
- If attempt is already submitted/completed, remainingSeconds = 0
- If assessment has no time limit, remainingSeconds = 0 and expiresAt = null
- Includes attempt status for contextual UI updates
    `,
  })
  @ApiParam({
    name: 'attemptId',
    description: 'Attempt UUID',
    type: 'string',
    format: 'uuid',
    example: '750e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Time remaining retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Time remaining fetched successfully',
        },
        data: {
          type: 'object',
          properties: {
            attemptId: {
              type: 'string',
              example: '750e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            assessmentId: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            status: {
              type: 'string',
              enum: ['in_progress', 'submitted', 'completed', 'abandoned'],
              example: 'in_progress',
            },
            startedAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
            expiresAt: {
              type: 'string',
              format: 'date-time',
              nullable: true,
              example: '2024-01-15T11:30:00.000Z',
            },
            timeLimitSeconds: {
              type: 'number',
              nullable: true,
              example: 3600,
            },
            remainingSeconds: {
              type: 'number',
              example: 900,
              minimum: 0,
            },
            isExpired: { type: 'boolean', example: false },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-01-15T11:00:00.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/time-remaining',
            },
            duration: { type: 'string', example: '26ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Time remaining fetched successfully',
        data: {
          attemptId: '750e8400-e29b-41d4-a716-446655440000',
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          status: 'in_progress',
          startedAt: '2024-01-15T10:30:00.000Z',
          expiresAt: '2024-01-15T11:30:00.000Z',
          timeLimitSeconds: 3600,
          remainingSeconds: 900,
          isExpired: false,
        },
        metadata: {
          timestamp: '2024-01-15T11:00:00.000Z',
          path: '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/time-remaining',
          duration: '26ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID format',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid attempt ID format. Please provide a valid UUID.',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Authentication required',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Unauthorized. Please provide a valid authentication token.',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'Forbidden - Insufficient permissions',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message:
          'You do not have permission to view this attempt. You can only view your own attempts.',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Attempt or assessment not found',
    schema: {
      examples: {
        'Attempt not found': {
          value: {
            success: false,
            statusCode: 404,
            message:
              'Attempt with ID 750e8400-e29b-41d4-a716-446655440000 not found',
          },
        },
        'Assessment not found': {
          value: {
            success: false,
            statusCode: 404,
            message: 'Assessment for this attempt no longer exists',
          },
        },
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
  async getAttemptTimeRemaining(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<GetAttemptTimeRemainingResponseDto>> {
    const startTime = Date.now();
    this.logger.debug(
      `[GET /:attemptId/time-remaining] User ${user.sub} (${user.email}, role: ${user.role}) fetching time remaining for attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[GET /:attemptId/time-remaining] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.attemptService.getAttemptTimeRemaining(
        attemptId,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.debug(
        `[GET /:attemptId/time-remaining] Time remaining computed for attempt ${attemptId} in ${duration}ms (remainingSeconds: ${result.remainingSeconds})`,
      );

      return ResponseHandler.success(result, {
        message: 'Time remaining fetched successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/attempts/${attemptId}/time-remaining`,
          remainingSeconds: result.remainingSeconds,
          expiresAt: result.expiresAt,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `[GET /:attemptId/time-remaining] Failed to fetch time remaining for attempt ${attemptId} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[GET /:attemptId/time-remaining] Unexpected error fetching time remaining for attempt ${attemptId} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while fetching time remaining. Please try again later.',
      );
    }
  }

  @Get(':attemptId/questions/:questionId')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 100, ttl: 60000 } })
  @ApiOperation({
    summary: 'Get single question for an attempt',
    description: `
Retrieves a specific question from an assessment attempt with its submitted answer (if any) and attempt context.

**Key Features:**
- Returns question in the order it was presented (preserves randomization)
- Includes submitted answer if available
- Provides question position in attempt (for navigation)
- Sanitizes question data (no correct answers for students)
- Validates question belongs to attempt

**Authorization:**
- **Student**: Can only view questions from their own attempts
- **Admin**: Can view any attempt's questions
- **Member**: Can view questions from attempts in their organization

**Use Cases:**
- Paginated assessment interface (one question per page)
- Single-question-at-a-time assessment flow
- Question navigation (next/previous buttons)
- Review specific question with saved answer

**Response Includes:**
- Question details (sanitized for students)
- Submitted answer (if any)
- Question position in attempt (1-based)
- Total questions count
- Attempt status
    `,
  })
  @ApiParam({
    name: 'attemptId',
    description: 'Attempt UUID',
    type: 'string',
    format: 'uuid',
    example: '750e8400-e29b-41d4-a716-446655440000',
  })
  @ApiParam({
    name: 'questionId',
    description: 'Question UUID',
    type: 'string',
    format: 'uuid',
    example: '850e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Question retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Question retrieved successfully',
        },
        data: {
          type: 'object',
          properties: {
            questionId: {
              type: 'string',
              example: '850e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            attemptId: {
              type: 'string',
              example: '750e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            assessmentId: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            question: {
              type: 'object',
              description: 'Question details',
            },
            answer: {
              type: 'object',
              nullable: true,
              description: 'Submitted answer (if any)',
              example: {
                selectedOptions: ['opt-1'],
                textAnswer: null,
              },
            },
            isAnswered: { type: 'boolean', example: true },
            position: { type: 'number', example: 5, minimum: 1 },
            totalQuestions: { type: 'number', example: 25, minimum: 0 },
            attemptStatus: {
              type: 'string',
              enum: [
                'in_progress',
                'completed',
                'submitted',
                'abandoned',
                'timed_out',
              ],
              example: 'in_progress',
            },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-01-15T10:35:00.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/questions/850e8400-e29b-41d4-a716-446655440000',
            },
            duration: { type: 'string', example: '89ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Question retrieved successfully',
        data: {
          questionId: '850e8400-e29b-41d4-a716-446655440000',
          attemptId: '750e8400-e29b-41d4-a716-446655440000',
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          question: {
            id: '850e8400-e29b-41d4-a716-446655440000',
            questionType: 'mcq_single',
            questionText: 'What is JavaScript?',
            questionData: {
              options: [
                { id: 'opt-1', text: 'A programming language' },
                { id: 'opt-2', text: 'A markup language' },
              ],
            },
            points: 10,
            difficulty: 'medium',
            order: 1,
          },
          answer: {
            selectedOptions: ['opt-1'],
            textAnswer: null,
          },
          isAnswered: true,
          position: 5,
          totalQuestions: 25,
          attemptStatus: 'in_progress',
        },
        metadata: {
          timestamp: '2024-01-15T10:35:00.000Z',
          path: '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/questions/850e8400-e29b-41d4-a716-446655440000',
          duration: '89ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID format',
    schema: {
      examples: {
        'Invalid attempt UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid attempt ID format. Please provide a valid UUID.',
          },
        },
        'Invalid question UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid question ID format. Please provide a valid UUID.',
          },
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Authentication required',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Unauthorized. Please provide a valid authentication token.',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'Forbidden - Insufficient permissions',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message:
          'You do not have permission to view this attempt. You can only view your own attempts.',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Attempt or question not found',
    schema: {
      examples: {
        'Attempt not found': {
          value: {
            success: false,
            statusCode: 404,
            message:
              'Attempt with ID 750e8400-e29b-41d4-a716-446655440000 not found',
          },
        },
        'Question not found': {
          value: {
            success: false,
            statusCode: 404,
            message:
              "Question with ID 850e8400-e29b-41d4-a716-446655440000 not found in this attempt's assessment",
          },
        },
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
  async getAttemptQuestion(
    @Param('attemptId') attemptId: string,
    @Param('questionId') questionId: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<GetAttemptQuestionResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[GET /:attemptId/questions/:questionId] User ${user.sub} (${user.email}, role: ${user.role}) retrieving question ${questionId} from attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[GET /:attemptId/questions/:questionId] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      if (!questionId || !this.isValidUUID(questionId)) {
        this.logger.warn(
          `[GET /:attemptId/questions/:questionId] Invalid question UUID format: ${questionId}`,
        );
        throw new BadRequestException(
          'Invalid question ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.attemptService.getAttemptQuestion(
        attemptId,
        questionId,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[GET /:attemptId/questions/:questionId] Retrieved question ${questionId} from attempt ${attemptId} in ${duration}ms (position ${result.position}/${result.totalQuestions})`,
      );

      return ResponseHandler.success(result, {
        message: 'Question retrieved successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/attempts/${attemptId}/questions/${questionId}`,
          attemptId: result.attemptId,
          questionId: result.questionId,
          position: `${result.position}/${result.totalQuestions}`,
          isAnswered: result.isAnswered,
          attemptStatus: result.attemptStatus,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `[GET /:attemptId/questions/:questionId] Failed to retrieve question ${questionId} from attempt ${attemptId} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[GET /:attemptId/questions/:questionId] Unexpected error retrieving question ${questionId} from attempt ${attemptId} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving the question. Please try again later.',
      );
    }
  }

  @Post(':attemptId/autosave')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'Auto-save answers (draft)',
    description: `
Auto-saves one or more answers for an in-progress attempt without submitting it. Designed for periodic polling (e.g., every 30 seconds) to persist draft answers and time tracking.

**Key Features:**
- Saves multiple answers in one request
- Marks entries as drafts (isDraft: true)
- Updates per-question time spent and attempt metadata (lastAutoSaveAt)
- Can optionally update total time spent (timeSpentSeconds)

**Edge Cases:**
- Rejects auto-save if attempt already submitted/completed
- Validates each answer against its question type
- Ensures questions belong to the attempt's assessment
    `,
  })
  @ApiParam({
    name: 'attemptId',
    description: 'Attempt UUID',
    type: 'string',
    format: 'uuid',
    example: '750e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({
    description: 'Auto-save payload (draft answers)',
    type: AutoSaveAttemptRequestDto,
    examples: {
      default: {
        summary: 'Auto-save batch',
        value: {
          answers: [
            {
              questionId: '850e8400-e29b-41d4-a716-446655440000',
              answerData: { selectedOptions: ['opt-1'] },
              timeSpent: 30,
            },
            {
              questionId: '950e8400-e29b-41d4-a716-446655440000',
              answerText: 'Promises let you handle async flows elegantly.',
              timeSpent: 45,
            },
          ],
          timeSpentSeconds: 780,
          lastActiveAt: '2024-01-15T10:42:30.000Z',
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Auto-save completed successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Auto-save completed successfully',
        },
        data: {
          type: 'object',
          properties: {
            attemptId: {
              type: 'string',
              example: '750e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            assessmentId: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            status: {
              type: 'string',
              enum: ['in_progress', 'submitted', 'completed', 'abandoned'],
              example: 'in_progress',
            },
            savedAnswers: {
              type: 'number',
              example: 2,
              minimum: 0,
            },
            lastSavedAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:42:30.000Z',
            },
            isDraft: { type: 'boolean', example: true },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-01-15T10:42:30.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/autosave',
            },
            duration: { type: 'string', example: '42ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Auto-save completed successfully',
        data: {
          attemptId: '750e8400-e29b-41d4-a716-446655440000',
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          status: 'in_progress',
          savedAnswers: 2,
          lastSavedAt: '2024-01-15T10:42:30.000Z',
          isDraft: true,
        },
        metadata: {
          timestamp: '2024-01-15T10:42:30.000Z',
          path: '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/autosave',
          duration: '42ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID or payload',
    schema: {
      examples: {
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid attempt ID format. Please provide a valid UUID.',
          },
        },
        'No answers': {
          value: {
            success: false,
            statusCode: 400,
            message: 'At least one answer is required for auto-save.',
          },
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Authentication required',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Unauthorized. Please provide a valid authentication token.',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'Forbidden - Insufficient permissions',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message:
          'You do not have permission to view this attempt. You can only view your own attempts.',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Attempt not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Attempt with ID 750e8400-e29b-41d4-a716-446655440000 not found',
      },
    },
  })
  @ApiConflictResponse({
    description: 'Conflict - Attempt already submitted',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Cannot auto-save answers. This attempt has already been submitted or completed.',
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
  async autoSaveAnswers(
    @Param('attemptId') attemptId: string,
    @Body() payload: AutoSaveAttemptRequestDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<AutoSaveAttemptResponseDto>> {
    const startTime = Date.now();
    this.logger.debug(
      `[POST /:attemptId/autosave] User ${user.sub} (${user.email}, role: ${user.role}) auto-saving answers for attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[POST /:attemptId/autosave] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.attemptService.autoSaveAnswers(
        attemptId,
        payload,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.debug(
        `[POST /:attemptId/autosave] Auto-saved ${result.savedAnswers} answers for attempt ${attemptId} in ${duration}ms`,
      );

      return ResponseHandler.success(result, {
        message: 'Auto-save completed successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/attempts/${attemptId}/autosave`,
          savedAnswers: result.savedAnswers,
          lastSavedAt: result.lastSavedAt,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `[POST /:attemptId/autosave] Failed to auto-save answers for attempt ${attemptId} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[POST /:attemptId/autosave] Unexpected error auto-saving answers for attempt ${attemptId} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while auto-saving answers. Please try again later.',
      );
    }
  }

  /**
   * Submit or update answer for a question in an attempt
   */
  @Post(':attemptId/answers')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary: 'Submit or update answer for a question',
    description: `
Saves or updates an answer for a specific question in an assessment attempt. Supports draft answers for auto-save functionality.

**Key Features:**
- Validates answer format matches question type
- Supports draft answers (for auto-save every 30s)
- Tracks time spent per question
- Updates existing answers (overwrites previous answer)
- Transaction-based updates for data integrity

**Authorization:**
- **Student**: Can only submit answers for their own attempts
- **Admin**: Can submit answers for any attempt
- **Member**: Can submit answers for attempts in their organization

**Answer Format by Question Type:**
- **MCQ Single**: \`answerData.selectedOption\` (string) or \`answerData.selectedOptions[0]\`
- **MCQ Multiple**: \`answerData.selectedOptions\` (string[])
- **Short/Long Answer**: \`answerText\` (string)
- **Code**: \`answerData.code\` (string) and \`answerData.language\` (string)
- **AI Interview**: \`answerData.transcript\` (string) or \`answerData.audioUrl\` (string)

**Auto-Save Support:**
- Set \`isDraft: true\` for auto-save operations
- Draft answers are saved but not counted as complete
- Recommended: Auto-save every 30 seconds
- Final submission should use \`isDraft: false\`

**Validation:**
- Answer format must match question type
- Option IDs must be valid (for MCQ questions)
- Text answers cannot be empty
- Code answers must have code content
    `,
  })
  @ApiParam({
    name: 'attemptId',
    description: 'Attempt UUID',
    type: 'string',
    format: 'uuid',
    example: '750e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({
    description: 'Answer submission data',
    type: SubmitAnswerRequestDto,
    examples: {
      'MCQ Single': {
        summary: 'MCQ Single Choice Answer',
        value: {
          questionId: '850e8400-e29b-41d4-a716-446655440000',
          answerData: {
            selectedOption: 'opt-1',
          },
          timeSpent: 120,
          isDraft: false,
        },
      },
      'MCQ Multiple': {
        summary: 'MCQ Multiple Choice Answer',
        value: {
          questionId: '850e8400-e29b-41d4-a716-446655440000',
          answerData: {
            selectedOptions: ['opt-1', 'opt-2'],
          },
          timeSpent: 180,
          isDraft: false,
        },
      },
      'Text Answer': {
        summary: 'Short/Long Answer',
        value: {
          questionId: '850e8400-e29b-41d4-a716-446655440000',
          answerText:
            'JavaScript is a programming language used for web development.',
          timeSpent: 240,
          isDraft: false,
        },
      },
      'Code Answer': {
        summary: 'Code Question Answer',
        value: {
          questionId: '850e8400-e29b-41d4-a716-446655440000',
          answerData: {
            code: 'function add(a, b) { return a + b; }',
            language: 'javascript',
          },
          timeSpent: 600,
          isDraft: false,
        },
      },
      'Auto-Save Draft': {
        summary: 'Auto-Save Draft Answer',
        value: {
          questionId: '850e8400-e29b-41d4-a716-446655440000',
          answerData: {
            selectedOptions: ['opt-1'],
          },
          timeSpent: 90,
          isDraft: true,
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Answer saved successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Answer saved successfully',
        },
        data: {
          type: 'object',
          properties: {
            attemptId: {
              type: 'string',
              example: '750e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            questionId: {
              type: 'string',
              example: '850e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            isDraft: { type: 'boolean', example: false },
            savedAt: {
              type: 'string',
              example: '2024-01-15T10:35:00.000Z',
              format: 'date-time',
            },
            timeSpent: {
              type: 'number',
              nullable: true,
              example: 120,
              minimum: 0,
            },
            isAnswered: { type: 'boolean', example: true },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-01-15T10:35:00.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/answers',
            },
            duration: { type: 'string', example: '78ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Answer saved successfully',
        data: {
          attemptId: '750e8400-e29b-41d4-a716-446655440000',
          questionId: '850e8400-e29b-41d4-a716-446655440000',
          isDraft: false,
          savedAt: '2024-01-15T10:35:00.000Z',
          timeSpent: 120,
          isAnswered: true,
        },
        metadata: {
          timestamp: '2024-01-15T10:35:00.000Z',
          path: '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/answers',
          duration: '78ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID format or answer format',
    schema: {
      examples: {
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid attempt ID format. Please provide a valid UUID.',
          },
        },
        'Invalid answer format': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'MCQ single choice questions require selectedOption (string) or selectedOptions (array with one element).',
          },
        },
        'Invalid option ID': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Invalid option ID: opt-99. Must be one of: opt-1, opt-2, opt-3',
          },
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Authentication required',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Unauthorized. Please provide a valid authentication token.',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'Forbidden - Insufficient permissions',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message:
          'You do not have permission to view this attempt. You can only view your own attempts.',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Attempt or question not found',
    schema: {
      examples: {
        'Attempt not found': {
          value: {
            success: false,
            statusCode: 404,
            message:
              'Attempt with ID 750e8400-e29b-41d4-a716-446655440000 not found',
          },
        },
        'Question not found': {
          value: {
            success: false,
            statusCode: 404,
            message:
              "Question with ID 850e8400-e29b-41d4-a716-446655440000 not found in this attempt's assessment",
          },
        },
      },
    },
  })
  @ApiConflictResponse({
    description: 'Conflict - Attempt already submitted',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Cannot submit answer. This attempt has already been submitted or completed.',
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
          'An unexpected error occurred while saving the answer. Please try again later.',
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
  async submitAnswer(
    @Param('attemptId') attemptId: string,
    @Body() submitDto: SubmitAnswerRequestDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<SubmitAnswerResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /:attemptId/answers] User ${user.sub} (${user.email}, role: ${user.role}) submitting answer for question ${submitDto.questionId} in attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[POST /:attemptId/answers] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.attemptService.submitAnswer(
        attemptId,
        submitDto,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /:attemptId/answers] Answer saved for question ${submitDto.questionId} in attempt ${attemptId} in ${duration}ms (draft: ${result.isDraft}, answered: ${result.isAnswered})`,
      );

      return ResponseHandler.success(result, {
        message: 'Answer saved successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/attempts/${attemptId}/answers`,
          attemptId: result.attemptId,
          questionId: result.questionId,
          isDraft: result.isDraft,
          isAnswered: result.isAnswered,
          timeSpent: result.timeSpent,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `[POST /:attemptId/answers] Failed to submit answer for question ${submitDto.questionId} in attempt ${attemptId} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[POST /:attemptId/answers] Unexpected error submitting answer for question ${submitDto.questionId} in attempt ${attemptId} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while saving the answer. Please try again later.',
      );
    }
  }

  @Post(':attemptId/submit')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Submit entire assessment attempt',
    description: `
Finalizes an assessment attempt by marking it as submitted, calculating scores for auto-gradable questions (MCQ), and triggering AI evaluation if configured.

**Key Features:**
- Marks attempt as SUBMITTED
- Auto-grades MCQ questions (compares answers with correct answers)
- Calculates total score and percentage
- Determines if attempt passed (score >= passingScore)
- Triggers AI evaluation if assessment has AI evaluation configured
- Calculates time spent from start to submission

**Authorization:**
- **Student**: Can only submit their own attempts
- **Admin**: Can submit any attempt
- **Member**: Can submit attempts in their organization

**Auto-Grading Logic:**
- **MCQ Single**: Full points if correct, 0 if incorrect
- **MCQ Multiple**: Full points if all correct, partial credit if configured
- **Other types**: Not auto-graded (pending manual/AI evaluation)

**Evaluation Status:**
- \`auto_graded\`: All questions are MCQ and have been auto-graded
- \`ai_evaluating\`: Has non-MCQ questions that need AI evaluation
- \`pending_manual\`: Has questions that need manual evaluation

**Response:**
- Includes calculated score (if auto-graded)
- Includes evaluation status
- Includes submission confirmation message
    `,
  })
  @ApiParam({
    name: 'attemptId',
    description: 'Attempt UUID to submit',
    type: 'string',
    format: 'uuid',
    example: '750e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Attempt submitted successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Assessment submitted successfully. Your score is 85.50%.',
        },
        data: {
          type: 'object',
          properties: {
            attemptId: {
              type: 'string',
              example: '750e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            assessmentId: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            status: {
              type: 'string',
              enum: ['submitted'],
              example: 'submitted',
            },
            submittedAt: {
              type: 'string',
              example: '2024-01-15T11:30:00.000Z',
              format: 'date-time',
            },
            timeSpentSeconds: {
              type: 'number',
              example: 3600,
              minimum: 0,
            },
            score: {
              type: 'number',
              nullable: true,
              example: 85.5,
              minimum: 0,
              maximum: 100,
            },
            isPassed: { type: 'boolean', example: true },
            answeredQuestions: { type: 'number', example: 25, minimum: 0 },
            totalQuestions: { type: 'number', example: 25, minimum: 0 },
            evaluationStatus: {
              type: 'string',
              nullable: true,
              example: 'auto_graded',
            },
            aiEvaluationTriggered: { type: 'boolean', example: false },
            message: {
              type: 'string',
              example:
                'Assessment submitted successfully. Your score is 85.50%.',
            },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-01-15T11:30:00.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/submit',
            },
            duration: { type: 'string', example: '245ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment submitted successfully. Your score is 85.50%.',
        data: {
          attemptId: '750e8400-e29b-41d4-a716-446655440000',
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          status: 'submitted',
          submittedAt: '2024-01-15T11:30:00.000Z',
          timeSpentSeconds: 3600,
          score: 85.5,
          isPassed: true,
          answeredQuestions: 25,
          totalQuestions: 25,
          evaluationStatus: 'auto_graded',
          aiEvaluationTriggered: false,
          message: 'Assessment submitted successfully. Your score is 85.50%.',
        },
        metadata: {
          timestamp: '2024-01-15T11:30:00.000Z',
          path: '/api/v1/attempts/750e8400-e29b-41d4-a716-446655440000/submit',
          duration: '245ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description:
      'Bad Request - Invalid UUID format or assessment has no questions',
    schema: {
      examples: {
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid attempt ID format. Please provide a valid UUID.',
          },
        },
        'No questions': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Cannot submit attempt. Assessment has no questions.',
          },
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Authentication required',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Unauthorized. Please provide a valid authentication token.',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'Forbidden - Insufficient permissions',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message:
          'You do not have permission to submit this attempt. You can only submit your own attempts.',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Attempt or assessment not found',
    schema: {
      examples: {
        'Attempt not found': {
          value: {
            success: false,
            statusCode: 404,
            message:
              'Attempt with ID 750e8400-e29b-41d4-a716-446655440000 not found',
          },
        },
        'Assessment not found': {
          value: {
            success: false,
            statusCode: 404,
            message: 'Assessment for this attempt no longer exists',
          },
        },
      },
    },
  })
  @ApiConflictResponse({
    description: 'Conflict - Attempt already submitted',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Cannot submit attempt. This attempt has already been submitted or completed.',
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
          'An unexpected error occurred while submitting the attempt. Please try again later.',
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
  async submitAttempt(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<SubmitAttemptResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /:attemptId/submit] User ${user.sub} (${user.email}, role: ${user.role}) submitting attempt: ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[POST /:attemptId/submit] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.attemptService.submitAttempt(attemptId, user);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /:attemptId/submit] Attempt ${attemptId} submitted successfully in ${duration}ms (score: ${result.score}, passed: ${result.isPassed}, evaluation: ${result.evaluationStatus})`,
      );

      return ResponseHandler.success(result, {
        message: result.message,
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/attempts/${attemptId}/submit`,
          attemptId: result.attemptId,
          assessmentId: result.assessmentId,
          score: result.score,
          isPassed: result.isPassed,
          evaluationStatus: result.evaluationStatus,
          aiEvaluationTriggered: result.aiEvaluationTriggered,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `[POST /:attemptId/submit] Failed to submit attempt ${attemptId} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[POST /:attemptId/submit] Unexpected error submitting attempt ${attemptId} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while submitting the attempt. Please try again later.',
      );
    }
  }

  /**
   * Auto-grade assessment attempt
   *
   * Automatically grades MCQ and code questions, calculates total score,
   * and updates attempt score and isPassed status.
   */
  @Post(':attemptId/auto-grade')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Auto-grade MCQ and code questions',
    description: `
Automatically grades MCQ and code questions for an assessment attempt.

**Key Features:**
- Auto-grades MCQ questions (single and multiple choice)
- Auto-grades code questions by executing code against test cases
- Calculates total score and per-question scores
- Updates attempt score and isPassed status
- Returns detailed grading results per question

**Authorization:**
- **Student**: Can only auto-grade their own attempts
- **Admin**: Can auto-grade any attempt
- **Member**: Can auto-grade attempts in their organization

**Grading Logic:**
- **MCQ Single**: Full points if correct, 0 if incorrect
- **MCQ Multiple**: Full points if all correct (or partial credit if configured)
- **Code**: Score based on test cases passed (points * (passed / total))

**Edge Cases Handled:**
- Attempt not found or invalid
- Attempt already submitted/completed
- Questions without answers (skipped)
- Code execution errors (handled gracefully)
- Missing test cases or invalid code structure
- Questions without points (skipped in score calculation)
    `,
  })
  @ApiParam({
    name: 'attemptId',
    description: 'Attempt UUID to auto-grade',
    type: 'string',
    format: 'uuid',
    example: '750e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Auto-grading completed successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Auto-grading completed successfully',
        },
        data: {
          type: 'object',
          properties: {
            attemptId: {
              type: 'string',
              example: '750e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            assessmentId: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
              format: 'uuid',
            },
            totalScore: { type: 'number', example: 85.5, minimum: 0, maximum: 100 },
            totalPointsEarned: { type: 'number', example: 85.5, minimum: 0 },
            totalMaxPoints: { type: 'number', example: 100.0, minimum: 0 },
            isPassed: { type: 'boolean', example: true },
            questionsGraded: { type: 'number', example: 25, minimum: 0 },
            totalQuestions: { type: 'number', example: 25, minimum: 0 },
            questionResults: { type: 'array', items: { type: 'object' } },
            mcqGraded: { type: 'number', example: 20, minimum: 0 },
            codeGraded: { type: 'number', example: 5, minimum: 0 },
            gradedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID format',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid attempt ID format. Please provide a valid UUID.',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Authentication required',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Unauthorized. Please provide a valid authentication token.',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'Forbidden - Insufficient permissions',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message:
          'You do not have permission to grade this attempt. You can only grade your own attempts.',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Attempt not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Attempt with ID 750e8400-e29b-41d4-a716-446655440000 not found',
      },
    },
  })
  @ApiConflictResponse({
    description: 'Conflict - Attempt not in valid state for grading',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Cannot auto-grade attempt. Attempt must be submitted or completed.',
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
          'An unexpected error occurred while auto-grading the attempt. Please try again later.',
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
  async autoGradeAttempt(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<AutoGradeAttemptResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /:attemptId/auto-grade] User ${user.sub} (${user.email}, role: ${user.role}) auto-grading attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[POST /:attemptId/auto-grade] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.attemptService.autoGradeAttempt(
        attemptId,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /:attemptId/auto-grade] Auto-graded attempt ${attemptId} in ${duration}ms (score: ${result.totalScore}, passed: ${result.isPassed}, graded: ${result.questionsGraded}/${result.totalQuestions})`,
      );

      return ResponseHandler.success(result, {
        message: 'Auto-grading completed successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/attempts/${attemptId}/auto-grade`,
          attemptId: result.attemptId,
          assessmentId: result.assessmentId,
          totalScore: result.totalScore,
          isPassed: result.isPassed,
          questionsGraded: `${result.questionsGraded}/${result.totalQuestions}`,
          mcqGraded: result.mcqGraded,
          codeGraded: result.codeGraded,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `[POST /:attemptId/auto-grade] Failed to auto-grade attempt ${attemptId} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[POST /:attemptId/auto-grade] Unexpected error auto-grading attempt ${attemptId} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while auto-grading the attempt. Please try again later.',
      );
    }
  }

  /**
   * Validate UUID format
   *
   * Checks if a string is a valid UUID v4.
   *
   * @param uuid - String to validate
   * @returns True if valid UUID, false otherwise
   */
  private isValidUUID(uuid: string): boolean {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }
}
