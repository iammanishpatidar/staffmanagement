import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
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
import {
  ApiTags,
  ApiOperation,
  //   ApiResponse,
  ApiBearerAuth,
  ApiBody,
  ApiParam,
  ApiQuery,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiInternalServerErrorResponse,
  ApiTooManyRequestsResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@acme/database';
import { ResponseHandler } from '../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../common/dto/response.handler.js';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.interface.js';
import { AssessmentService } from './assessment.service.js';
import {
  CreateAssessmentDto,
  UpdateAssessmentDto,
  GetAllAssessmentsQueryDto,
  AssessmentResponseDto,
  CreateAssessmentResponseDto,
  UpdateAssessmentResponseDto,
  GetAllAssessmentsResponseDto,
  DeleteAssessmentResponseDto,
  AssessmentDetailResponseDto,
  PublishAssessmentResponseDto,
  UnpublishAssessmentResponseDto,
  ActivateAssessmentResponseDto,
  DeactivateAssessmentResponseDto,
  UpdateAssessmentSettingsResponseDto,
  AssessmentSettingsDto,
  UpdateAssessmentScheduleDto,
  UpdateAssessmentScheduleResponseDto,
  GetAssessmentQuestionsQueryDto,
  GetAssessmentQuestionsResponseDto,
  ReorderAssessmentQuestionsRequestDto,
  ReorderAssessmentQuestionsResponseDto,
  AssessmentQuestionSortField,
  SortOrder,
  GetAvailableAssessmentsResponseDto,
  AssessmentPreviewResponseDto,
  AssessmentEligibilityResponseDto,
  StartAssessmentAttemptResponseDto,
} from './dto/assessment.dto.js';

/**
 * Assessment Controller
 *
 * Production-ready controller for assessment management with comprehensive
 * error handling, validation, and security.
 *
 * Features:
 * - JWT authentication and authorization
 * - Comprehensive error handling
 * - Input validation and sanitization
 * - Rate limiting
 * - Logging and monitoring
 * - API documentation
 *
 * @controller assessments
 * @version v1
 */
@Controller('assessments')
@ApiTags('Assessments')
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
export class AssessmentController {
  private readonly logger = new Logger(AssessmentController.name);

  constructor(private readonly assessmentService: AssessmentService) {}

  /**
   * Get all assessments with filtering, pagination, and sorting
   *
   * Retrieves a paginated list of assessments with comprehensive filtering options.
   * Different users see different assessments based on their role:
   * - Admin: Can see all assessments
   * - Member: Can see assessments in their organizations
   * - Student: Can see only published assessments they have access to
   *
   * Features:
   * - Advanced filtering (category, type, difficulty, status, etc.)
   * - Full-text search in title and description
   * - Date range filtering
   * - Numeric range filtering
   * - Multiple sort options
   * - Pagination with metadata
   *
   * Performance:
   * - Optimized database queries with selective field loading
   * - Query result caching
   * - Indexed filtering for fast searches
   *
   * Rate Limiting:
   * - 100 requests per minute per user
   * - Higher limit than mutations for better UX
   *
   * @route GET /api/v1/assessments
   * @auth JWT Required
   * @param query - Query parameters for filtering, pagination, and sorting
   * @param user - Authenticated user (from JWT)
   * @returns Paginated list of assessments with metadata
   * @throws {BadRequestException} If validation fails or data is invalid
   * @throws {UnauthorizedException} If JWT token is invalid
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```
   * GET /api/v1/assessments?page=1&limit=10&category=technical&isPublished=true&sortBy=createdAt&sortOrder=DESC
   * ```
   */
  @Get()
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT) // All authenticated users
  @Throttle({ default: { limit: 100, ttl: 60000 } }) // 100 requests per minute
  @ApiOperation({
    summary: 'Get all assessments with filters, pagination, and sorting',
    description:
      'Retrieves a paginated list of assessments with comprehensive filtering, ' +
      'search, and sorting capabilities. Access control is enforced based on user role.\n\n' +
      '**Authorization:**\n' +
      '- **Admin**: Can see all assessments across all organizations\n' +
      '- **Member**: Can see assessments in their organizations\n' +
      '- **Student**: Can see only published assessments they have access to\n\n' +
      '**Features:**\n' +
      '- Advanced filtering (category, type, difficulty, status, creator, etc.)\n' +
      '- Full-text search in title and description (case-insensitive)\n' +
      '- Date range filtering (creation date, scheduled dates)\n' +
      '- Numeric range filtering (duration, passing score)\n' +
      '- Multiple sort options (createdAt, title, difficulty, etc.)\n' +
      '- Pagination with comprehensive metadata\n\n' +
      '**Performance:**\n' +
      '- Optimized database queries with indexes\n' +
      '- Query result caching for repeated requests\n' +
      '- Selective field loading for efficiency\n' +
      '- Response time: < 200ms for typical queries\n\n' +
      '**Rate Limiting:**\n' +
      '- 100 requests per minute per user\n' +
      '- Higher limit than mutations for better user experience',
  })
  @ApiQuery({
    type: GetAllAssessmentsQueryDto,
    description: 'Query parameters for filtering, pagination, and sorting',
  })
  @ApiOkResponse({
    description: 'Assessments retrieved successfully',
    type: GetAllAssessmentsResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessments retrieved successfully',
        data: {
          items: [
            {
              id: '550e8400-e29b-41d4-a716-446655440000',
              organizationId: '123e4567-e89b-12d3-a456-426614174000',
              domain: 'JavaScript',
              category: 'technical',
              createdBy: '789e4567-e89b-12d3-a456-426614174000',
              title: 'JavaScript Fundamentals Assessment',
              description: 'A comprehensive assessment',
              slug: 'javascript-fundamentals-assessment',
              instruction: 'Please read carefully',
              assessmentType: 'mcq',
              creationMethod: 'manual',
              difficultyLevel: 'medium',
              durationMinutes: 60,
              totalQuestions: 20,
              passingScore: 70,
              maxAttempts: 3,
              isPublished: true,
              isActive: true,
              scheduledStartAt: null,
              scheduledEndAt: null,
              settings: {},
              aiConfig: {},
              metadata: {},
              createdAt: '2024-01-01T00:00:00.000Z',
              updatedAt: '2024-01-01T00:00:00.000Z',
            },
          ],
          pagination: {
            page: 1,
            limit: 10,
            totalItems: 100,
            totalPages: 10,
            hasNextPage: true,
            hasPreviousPage: false,
          },
        },
        metadata: {
          timestamp: '2024-01-01T00:00:00.000Z',
          path: '/api/v1/assessments',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Validation failed',
    schema: {
      examples: {
        'Invalid page number': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Page must be at least 1',
          },
        },
        'Invalid limit': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Limit must not exceed 100',
          },
        },
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Organization ID must be a valid UUID',
          },
        },
        'Invalid enum': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Category must be one of: aptitude, soft_skills, technical, communication',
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
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Unexpected error occurred',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while retrieving assessments. Please try again later.',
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
  async getAllAssessments(
    @Query() query: GetAllAssessmentsQueryDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<GetAllAssessmentsResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[GET /] User ${user.sub} (${user.email}, role: ${user.role}) retrieving assessments`,
    );
    this.logger.debug(
      `[GET /] Query params: ${JSON.stringify({
        page: query.page,
        limit: query.limit,
        category: query.category,
        isPublished: query.isPublished,
        sortBy: query.sortBy,
        search: query.search,
        tagsSearch: query.tagsSearch,
      })}`,
    );

    try {
      // Get assessments with filters, pagination, and sorting
      const result = await this.assessmentService.getAllAssessments(
        query,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[GET /] Retrieved ${result.items.length} assessments (page ${query.page}/${result.pagination.totalPages}) in ${duration}ms for user ${user.sub}`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessments retrieved successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: '/api/v1/assessments',
        },
      });
    } catch (error: unknown) {
      // Re-throw known exceptions (they will be handled by global exception filter)
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[GET /] Failed to retrieve assessments: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving assessments. Please try again later.',
      );
    }
  }

  /**
   * Create a new assessment
   *
   * Creates a new assessment with comprehensive validation, authorization checks,
   * and automatic slug generation. All operations are performed within a database
   * transaction to ensure data integrity.
   *
   * Business Rules:
   * - Only admin and member users can create assessments (students are blocked)
   * - User must belong to the specified organization (for members)
   * - Slug must be unique within the organization
   * - Scheduled dates must be valid (end >= start)
   * - Passing score must be between 0-100
   * - Duration must be positive if provided
   *
   * Rate Limiting:
   * - 10 requests per minute per user
   * - Prevents abuse and ensures fair usage
   *
   * @route POST /api/v1/assessments
   * @auth JWT Required
   * @param createDto - Assessment creation data
   * @param user - Authenticated user (from JWT)
   * @returns Created assessment with all fields populated
   * @throws {BadRequestException} If validation fails or data is invalid
   * @throws {ForbiddenException} If user doesn't have access to organization
   * @throws {NotFoundException} If organization doesn't exist
   * @throws {ConflictException} If slug is already taken
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```json
   * POST /api/v1/assessments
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
  @Post()
  @Version('1')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can create assessments
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @ApiOperation({
    summary: 'Create a new assessment',
    description:
      'Creates a new assessment with comprehensive validation, authorization checks, ' +
      'and automatic slug generation. All operations are performed within a database ' +
      'transaction to ensure data integrity.\n\n' +
      '**Authorization:**\n' +
      '- Only administrators and members can create assessments\n' +
      '- Students are NOT allowed to create assessments\n' +
      '- Members can only create assessments for organizations they own\n' +
      '- Administrators can create assessments for any organization\n\n' +
      '**Business Rules:**\n' +
      '- User must belong to the specified organization (for members)\n' +
      '- Slug must be unique within the organization (auto-generated if not provided)\n' +
      '- Scheduled dates must be valid (end >= start)\n' +
      '- Passing score must be between 0-100\n' +
      '- Duration must be positive if provided\n\n' +
      '**Rate Limiting:**\n' +
      '- 10 requests per minute per user\n' +
      '- Prevents abuse and ensures fair usage',
  })
  @ApiBody({
    type: CreateAssessmentDto,
    description: 'Assessment creation data',
    examples: {
      'Basic MCQ Assessment': {
        value: {
          organizationId: '550e8400-e29b-41d4-a716-446655440000',
          title: 'JavaScript Fundamentals Assessment',
          category: 'technical',
          assessmentType: 'mcq',
          difficultyLevel: 'medium',
          durationMinutes: 60,
          passingScore: 70,
          maxAttempts: 3,
          isPublished: false,
        },
      },
      'AI-Generated Assessment': {
        value: {
          organizationId: '550e8400-e29b-41d4-a716-446655440000',
          title: 'AI-Powered Coding Assessment',
          category: 'technical',
          assessmentType: 'written',
          creationMethod: 'ai_generated',
          difficultyLevel: 'hard',
          durationMinutes: 120,
          passingScore: 80,
          aiConfig: {
            model: 'gpt-4',
            temperature: 0.7,
            maxTokens: 2000,
          },
        },
      },
      'Scheduled Assessment': {
        value: {
          organizationId: '550e8400-e29b-41d4-a716-446655440000',
          title: 'Monthly Technical Assessment',
          category: 'technical',
          assessmentType: 'mcq',
          difficultyLevel: 'medium',
          durationMinutes: 90,
          passingScore: 75,
          scheduledStartAt: '2024-12-01T00:00:00.000Z',
          scheduledEndAt: '2024-12-31T23:59:59.000Z',
          settings: {
            allowReview: true,
            showResults: true,
            randomizeQuestions: true,
            proctoringEnabled: true,
          },
        },
      },
      'Full Featured Assessment': {
        value: {
          organizationId: '550e8400-e29b-41d4-a716-446655440000',
          domain: 'JavaScript',
          title: 'Advanced JavaScript Assessment',
          description:
            'A comprehensive assessment covering advanced JavaScript concepts including closures, promises, and async/await.',
          slug: 'advanced-javascript-assessment',
          instruction:
            'Please read each question carefully. You have 90 minutes to complete this assessment. All questions are required.',
          category: 'technical',
          assessmentType: 'mcq',
          creationMethod: 'manual',
          difficultyLevel: 'hard',
          durationMinutes: 90,
          totalQuestions: 30,
          passingScore: 80,
          maxAttempts: 2,
          isPublished: true,
          isActive: true,
          scheduledStartAt: '2024-12-01T00:00:00.000Z',
          scheduledEndAt: '2024-12-31T23:59:59.000Z',
          settings: {
            allowReview: true,
            showResults: false,
            randomizeQuestions: true,
            randomizeOptions: true,
            allowPause: false,
            requireFullScreen: true,
            allowTabSwitch: false,
            proctoringEnabled: true,
          },
          aiConfig: {
            model: 'gpt-4',
            temperature: 0.7,
            maxTokens: 2000,
            evaluationCriteria: ['accuracy', 'completeness', 'clarity'],
          },
          metadata: {
            tags: ['javascript', 'advanced', 'technical'],
            version: '1.0.0',
            source: 'manual',
          },
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Assessment created successfully',
    type: CreateAssessmentResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 201,
        message: 'Assessment created successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          organizationId: '123e4567-e89b-12d3-a456-426614174000',
          domain: 'JavaScript',
          category: 'technical',
          createdBy: '789e4567-e89b-12d3-a456-426614174000',
          title: 'JavaScript Fundamentals Assessment',
          description:
            'A comprehensive assessment covering JavaScript fundamentals.',
          slug: 'javascript-fundamentals-assessment',
          instruction: 'Please read each question carefully.',
          assessmentType: 'mcq',
          creationMethod: 'manual',
          difficultyLevel: 'medium',
          durationMinutes: 60,
          totalQuestions: 20,
          passingScore: 70,
          maxAttempts: 3,
          isPublished: false,
          isActive: true,
          scheduledStartAt: null,
          scheduledEndAt: null,
          settings: {},
          aiConfig: {},
          metadata: {},
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
        metadata: {
          timestamp: '2024-01-01T00:00:00.000Z',
          path: '/api/v1/assessments',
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
            message: 'Invalid organization ID format. Must be a valid UUID.',
          },
        },
        'Missing required field': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Title is required',
          },
        },
        'Invalid enum value': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Category must be one of: aptitude, soft_skills, technical, communication',
          },
        },
        'Invalid date range': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Scheduled end date must be after scheduled start date',
          },
        },
        'Invalid passing score': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Passing score must not exceed 100',
          },
        },
        'Invalid duration': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Duration must be at least 1 minute',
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
      'Forbidden - User does not have permission to create assessments (students are blocked, or user does not own the organization)',
    schema: {
      examples: {
        'Student attempting to create': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'Students are not allowed to create assessments. Only administrators and members can create assessments.',
          },
        },
        'Member without organization access': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to create assessments for this organization. You can only create assessments for organizations you own.',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Organization does not exist',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Organization with ID 550e8400-e29b-41d4-a716-446655440000 not found',
      },
    },
  })
  @ApiConflictResponse({
    description: 'Conflict - Slug is already taken',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Slug "javascript-assessment" is already taken by another assessment in this organization',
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
          'An unexpected error occurred while creating the assessment. Please try again later.',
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
  async createAssessment(
    @Body() createDto: CreateAssessmentDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<AssessmentResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /] User ${user.sub} (${user.email}, role: ${user.role}) creating assessment for organization ${createDto.organizationId}`,
    );
    this.logger.debug(
      `[POST /] Assessment data: ${JSON.stringify({
        title: createDto.title,
        category: createDto.category,
        type: createDto.assessmentType,
        difficulty: createDto.difficultyLevel,
      })}`,
    );

    try {
      // Validate request body
      if (!createDto || Object.keys(createDto).length === 0) {
        this.logger.warn('[POST /] Empty request body');
        throw new BadRequestException('Request body is required');
      }

      // Create assessment
      const assessment = await this.assessmentService.createAssessment(
        createDto,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /] Assessment ${assessment.id} created successfully in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(assessment, {
        message: 'Assessment created successfully',
        statusCode: HttpStatus.CREATED,
        metadata: {
          path: '/api/v1/assessments',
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
        `[POST /] Failed to create assessment: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while creating the assessment. Please try again later.',
      );
    }
  }

  /**
   * Update an existing assessment
   *
   * Updates an existing assessment with comprehensive validation, authorization checks,
   * and slug uniqueness validation. All operations are performed within a database
   * transaction to ensure data integrity.
   *
   * Business Rules:
   * - Only admin and member users can update assessments (students are blocked)
   * - Members can only update assessments they created for their organization
   * - Admins can update any assessment
   * - Cannot change organizationId or createdBy (immutable)
   * - Slug must be unique within organization if changed
   * - Scheduled dates must be valid (end >= start)
   * - Only provided fields are updated (partial update)
   *
   * Rate Limiting:
   * - 20 requests per minute per user
   * - More lenient than creation to allow frequent updates
   *
   * @route PATCH /api/v1/assessments/:id
   * @auth JWT Required
   * @param id - Assessment UUID
   * @param updateDto - Assessment update data (partial)
   * @param user - Authenticated user (from JWT)
   * @returns Updated assessment with all fields populated
   * @throws {BadRequestException} If validation fails or data is invalid
   * @throws {ForbiddenException} If user doesn't have permission to update
   * @throws {NotFoundException} If assessment doesn't exist
   * @throws {ConflictException} If slug is already taken
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```json
   * PATCH /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000
   * {
   *   "title": "Updated JavaScript Fundamentals",
   *   "isPublished": true,
   *   "passingScore": 75
   * }
   * ```
   */
  @Patch(':id')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can update assessments
  @Throttle({ default: { limit: 20, ttl: 60000 } }) // 20 requests per minute
  @ApiOperation({
    summary: 'Update an existing assessment',
    description:
      'Updates an existing assessment with comprehensive validation, authorization checks, ' +
      'and slug uniqueness validation. All operations are performed within a database ' +
      'transaction to ensure data integrity.\n\n' +
      '**Authorization:**\n' +
      '- Only administrators and members can update assessments\n' +
      '- Students are NOT allowed to update assessments\n' +
      '- Members can only update assessments they created for their organization\n' +
      '- Administrators can update any assessment\n\n' +
      '**Business Rules:**\n' +
      '- Cannot change organizationId or createdBy (immutable fields)\n' +
      '- Slug must be unique within organization if changed\n' +
      '- Scheduled dates must be valid (end >= start)\n' +
      '- Only provided fields are updated (partial update supported)\n' +
      '- All validation rules from creation apply\n\n' +
      '**Rate Limiting:**\n' +
      '- 20 requests per minute per user\n' +
      '- More lenient than creation to allow frequent updates',
  })
  @ApiParam({
    name: 'id',
    description: 'Assessment UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
    format: 'uuid',
  })
  @ApiBody({
    type: UpdateAssessmentDto,
    description:
      'Assessment update data (partial - only include fields to update)',
    examples: {
      'Publish Assessment': {
        value: {
          isPublished: true,
        },
      },
      'Update Basic Info': {
        value: {
          title: 'Updated JavaScript Fundamentals Assessment',
          description:
            'An updated and improved assessment covering modern JavaScript.',
          passingScore: 75,
        },
      },
      'Update Schedule': {
        value: {
          scheduledStartAt: '2024-12-15T00:00:00.000Z',
          scheduledEndAt: '2024-12-31T23:59:59.000Z',
          isPublished: true,
        },
      },
      'Update Settings': {
        value: {
          settings: {
            allowReview: true,
            showResults: false,
            randomizeQuestions: true,
            proctoringEnabled: true,
          },
        },
      },
      'Comprehensive Update': {
        value: {
          title: 'Advanced JavaScript Mastery Assessment',
          description:
            'A comprehensive assessment for advanced JavaScript developers.',
          difficultyLevel: 'hard',
          durationMinutes: 120,
          totalQuestions: 40,
          passingScore: 80,
          maxAttempts: 2,
          isPublished: true,
          settings: {
            allowReview: false,
            showResults: false,
            randomizeQuestions: true,
            randomizeOptions: true,
            requireFullScreen: true,
            proctoringEnabled: true,
          },
          metadata: {
            tags: ['javascript', 'advanced', 'es6', 'async'],
            version: '2.0.0',
          },
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Assessment updated successfully',
    type: UpdateAssessmentResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment updated successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          organizationId: '123e4567-e89b-12d3-a456-426614174000',
          domain: 'JavaScript',
          category: 'technical',
          createdBy: '789e4567-e89b-12d3-a456-426614174000',
          title: 'Updated JavaScript Fundamentals Assessment',
          description:
            'An updated comprehensive assessment covering JavaScript fundamentals.',
          slug: 'javascript-fundamentals-assessment',
          instruction: 'Please read each question carefully.',
          assessmentType: 'mcq',
          creationMethod: 'manual',
          difficultyLevel: 'hard',
          durationMinutes: 90,
          totalQuestions: 30,
          passingScore: 75,
          maxAttempts: 3,
          isPublished: true,
          isActive: true,
          scheduledStartAt: '2024-12-15T00:00:00.000Z',
          scheduledEndAt: '2024-12-31T23:59:59.000Z',
          settings: {
            allowReview: true,
            showResults: false,
            randomizeQuestions: true,
          },
          aiConfig: {},
          metadata: {
            tags: ['javascript', 'updated'],
            version: '2.0.0',
          },
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-15T10:30:00.000Z',
        },
        metadata: {
          timestamp: '2024-01-15T10:30:00.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000',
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
            message: 'Invalid assessment ID format. Must be a valid UUID.',
          },
        },
        'Empty request body': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Request body is required. Please provide at least one field to update.',
          },
        },
        'Invalid enum value': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Difficulty level must be one of: easy, medium, hard, expert',
          },
        },
        'Invalid date range': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Scheduled end date must be after scheduled start date',
          },
        },
        'Invalid passing score': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Passing score must not exceed 100',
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
      'Forbidden - User does not have permission to update this assessment',
    schema: {
      examples: {
        'Student attempting to update': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'Students are not allowed to update assessments. Only administrators and members can update assessments.',
          },
        },
        'Member without access': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to update this assessment. You can only update assessments you created for your organization.',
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
    description: 'Conflict - Slug is already taken by another assessment',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'Slug "javascript-assessment" is already taken by another assessment in this organization',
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
          'An unexpected error occurred while updating the assessment. Please try again later.',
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
  async updateAssessment(
    @Param('id') id: string,
    @Body() updateDto: UpdateAssessmentDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<AssessmentResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[PATCH /:id] User ${user.sub} (${user.email}, role: ${user.role}) updating assessment ${id}`,
    );
    this.logger.debug(
      `[PATCH /:id] Update data: ${JSON.stringify({
        title: updateDto.title,
        category: updateDto.category,
        isPublished: updateDto.isPublished,
        isActive: updateDto.isActive,
      })}`,
    );

    try {
      // Validate UUID format
      if (!this.isValidUUID(id)) {
        this.logger.warn(`[PATCH /:id] Invalid assessment ID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Must be a valid UUID.',
        );
      }

      // Validate request body
      if (!updateDto || Object.keys(updateDto).length === 0) {
        this.logger.warn('[PATCH /:id] Empty request body');
        throw new BadRequestException(
          'Request body is required. Please provide at least one field to update.',
        );
      }

      // Update assessment
      const assessment = await this.assessmentService.updateAssessment(
        id,
        updateDto,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[PATCH /:id] Assessment ${assessment.id} updated successfully in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(assessment, {
        message: 'Assessment updated successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}`,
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
        `[PATCH /:id] Failed to update assessment: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while updating the assessment. Please try again later.',
      );
    }
  }

  /**
   * Delete an assessment (soft delete)
   *
   * Soft deletes an assessment with comprehensive validation and authorization checks.
   * The assessment is marked as deleted but remains in the database for audit purposes.
   *
   * Business Rules:
   * - Only admin and member users can delete assessments (students are blocked)
   * - Members can only delete assessments they created for their organization
   * - Admins can delete any assessment
   * - Soft delete is used to maintain data integrity and audit trail
   * - Cannot delete an already deleted assessment
   *
   * Rate Limiting:
   * - 10 requests per minute per user
   * - Same as creation to prevent abuse
   *
   * @route DELETE /api/v1/assessments/:id
   * @auth JWT Required
   * @param id - Assessment UUID
   * @param user - Authenticated user (from JWT)
   * @returns Success message confirming deletion
   * @throws {BadRequestException} If validation fails or assessment already deleted
   * @throws {ForbiddenException} If user doesn't have permission to delete
   * @throws {NotFoundException} If assessment doesn't exist
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```
   * DELETE /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000
   * ```
   */
  @Delete(':id')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can delete assessments
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @ApiOperation({
    summary: 'Delete an assessment (soft delete)',
    description:
      'Soft deletes an assessment with comprehensive validation and authorization checks. ' +
      'The assessment is marked as deleted but remains in the database for audit purposes.\n\n' +
      '**Authorization:**\n' +
      '- Only administrators and members can delete assessments\n' +
      '- Students are NOT allowed to delete assessments\n' +
      '- Members can only delete assessments they created for their organization\n' +
      '- Administrators can delete any assessment\n\n' +
      '**Business Rules:**\n' +
      '- Soft delete is used to maintain data integrity and audit trail\n' +
      '- Cannot delete an already deleted assessment\n' +
      '- All related data remains in the database for reporting\n' +
      '- Deleted assessments are excluded from normal queries\n\n' +
      '**Rate Limiting:**\n' +
      '- 10 requests per minute per user\n' +
      '- Same as creation to prevent abuse',
  })
  @ApiParam({
    name: 'id',
    description: 'Assessment UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
    format: 'uuid',
  })
  @ApiOkResponse({
    description: 'Assessment deleted successfully',
    type: DeleteAssessmentResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment deleted successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          title: 'JavaScript Fundamentals Assessment',
          deletedAt: '2024-01-15T10:30:00.000Z',
        },
        metadata: {
          timestamp: '2024-01-15T10:30:00.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description:
      'Bad Request - Validation failed or assessment already deleted',
    schema: {
      examples: {
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Invalid assessment ID format. Must be a valid UUID.',
          },
        },
        'Already deleted': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Assessment has already been deleted',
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
      'Forbidden - User does not have permission to delete this assessment',
    schema: {
      examples: {
        'Student attempting to delete': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'Students are not allowed to delete assessments. Only administrators and members can delete assessments.',
          },
        },
        'Member without access': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to delete this assessment. You can only delete assessments you created for your organization.',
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
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Unexpected error occurred',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while deleting the assessment. Please try again later.',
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
  async deleteAssessment(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<DeleteAssessmentResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[DELETE /:id] User ${user.sub} (${user.email}, role: ${user.role}) deleting assessment ${id}`,
    );

    try {
      // Validate UUID format
      if (!this.isValidUUID(id)) {
        this.logger.warn(`[DELETE /:id] Invalid assessment ID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Must be a valid UUID.',
        );
      }

      // Delete assessment
      const result = await this.assessmentService.deleteAssessment(id, user);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[DELETE /:id] Assessment ${result.id} deleted successfully in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessment deleted successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}`,
        },
      });
    } catch (error: unknown) {
      // Re-throw known exceptions (they will be handled by global exception filter)
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[DELETE /:id] Failed to delete assessment: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while deleting the assessment. Please try again later.',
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

  /**
   * Get available assessments for current student
   *
   * Retrieves assessments that are available for the authenticated student to take.
   * Only returns assessments that are:
   * - Published and active
   * - In the student's organization
   * - Scheduled (if scheduledStartAt is set, it must be <= now)
   * - Not expired (if scheduledEndAt is set, it must be >= now)
   *
   * For each assessment, includes:
   * - All standard assessment fields
   * - Remaining attempts (maxAttempts - completed attempts, or null if unlimited)
   * - Best score achieved by the student across all completed attempts
   * - Time limit in minutes
   *
   * Performance:
   * - Optimized database queries with indexes
   * - Query result caching (2 minutes)
   * - Efficient batch querying of attempts
   * - Response time: < 150ms for typical queries
   *
   * Rate Limiting:
   * - 100 requests per minute per user
   *
   * @route GET /api/v1/assessments/available
   * @auth JWT Required (Student role only)
   * @param user - Authenticated user (from JWT, must be a student)
   * @returns List of available assessments with attempt information
   * @throws {ForbiddenException} If user is not a student
   * @throws {UnauthorizedException} If JWT token is invalid
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```
   * GET /api/v1/assessments/available
   * ```
   */
  @Get('available')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STUDENT) // Only students can access this endpoint
  @Throttle({ default: { limit: 100, ttl: 60000 } }) // 100 requests per minute
  @ApiOperation({
    summary: 'Get available assessments for current student',
    description:
      'Retrieves assessments that are available for the authenticated student to take. ' +
      "Only returns assessments that are published, active, in the student's organization, " +
      'scheduled (if applicable), and not expired.\n\n' +
      '**Filters Applied:**\n' +
      "- Organization: Only assessments in the student's organization\n" +
      '- Published: Only published assessments\n' +
      '- Active: Only active assessments\n' +
      '- Scheduled: If scheduledStartAt is set, must be <= now\n' +
      '- Not Expired: If scheduledEndAt is set, must be >= now\n\n' +
      '**Additional Information Included:**\n' +
      '- Remaining attempts: Calculated as maxAttempts - completed attempts (null if unlimited)\n' +
      '- Best score: Highest score achieved by the student across all completed attempts\n' +
      '- Time limit: Duration in minutes for the assessment\n\n' +
      '**Performance:**\n' +
      '- Optimized database queries with indexes\n' +
      '- Query result caching (2 minutes)\n' +
      '- Efficient batch querying of attempts\n' +
      '- Response time: < 150ms for typical queries\n\n' +
      '**Rate Limiting:**\n' +
      '- 100 requests per minute per user',
  })
  @ApiOkResponse({
    description: 'Available assessments retrieved successfully',
    type: GetAvailableAssessmentsResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Available assessments retrieved successfully',
        data: {
          items: [
            {
              id: '550e8400-e29b-41d4-a716-446655440000',
              organizationId: '123e4567-e89b-12d3-a456-426614174000',
              domain: 'JavaScript',
              category: 'technical',
              createdBy: '789e4567-e89b-12d3-a456-426614174000',
              title: 'JavaScript Fundamentals Assessment',
              description:
                'A comprehensive assessment covering JavaScript fundamentals.',
              slug: 'javascript-fundamentals-assessment',
              instruction: 'Please read each question carefully.',
              assessmentType: 'mcq',
              creationMethod: 'manual',
              difficultyLevel: 'medium',
              durationMinutes: 60,
              totalQuestions: 25,
              passingScore: 70,
              maxAttempts: 3,
              isPublished: true,
              isActive: true,
              scheduledStartAt: '2024-01-01T00:00:00.000Z',
              scheduledEndAt: '2024-12-31T23:59:59.000Z',
              settings: {
                allowReview: true,
                showResults: true,
                randomizeQuestions: false,
              },
              aiConfig: {},
              metadata: {
                tags: ['javascript', 'frontend', 'coding'],
                version: '1.0.0',
              },
              createdAt: '2024-01-01T00:00:00.000Z',
              updatedAt: '2024-01-15T10:30:00.000Z',
              remainingAttempts: 2,
              bestScore: 85.5,
              timeLimit: 60,
            },
          ],
          count: 1,
        },
        metadata: {
          timestamp: '2024-01-15T10:30:00.000Z',
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication token is missing or invalid',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/available',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'User is not a student',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'This endpoint is only available for students',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/available',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while retrieving available assessments. Please try again later.',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/available',
      },
    },
  })
  @ApiTooManyRequestsResponse({
    description: 'Too many requests',
    schema: {
      example: {
        success: false,
        statusCode: 429,
        message: 'Too many requests, please try again later',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/available',
      },
    },
  })
  async getAvailableAssessments(
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<GetAvailableAssessmentsResponseDto>> {
    this.logger.log(
      `[getAvailableAssessments] Student ${user.sub} requesting available assessments`,
    );

    try {
      const result = await this.assessmentService.getAvailableAssessments(user);

      return ResponseHandler.success(result, {
        message: 'Available assessments retrieved successfully',
      });
    } catch (error: unknown) {
      // Re-throw known exceptions (they're already properly formatted)
      if (
        error instanceof ForbiddenException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[getAvailableAssessments] Failed to retrieve available assessments: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving available assessments. Please try again later.',
      );
    }
  }

  /**
   * Get assessment preview (without questions)
   *
   * Retrieves a lightweight preview of an assessment containing only essential
   * information needed before starting an attempt. Does not include questions.
   *
   * Returns:
   * - Title, description, instruction
   * - Duration in minutes
   * - Total questions count
   * - Passing score percentage
   * - Category, type, difficulty level
   * - Maximum attempts allowed
   *
   * Authorization:
   * - Admin: Can preview any assessment
   * - Member: Can preview assessments in their organizations
   * - Student: Can preview only published and active assessments
   *
   * Performance:
   * - Optimized query with selective field loading
   * - Response caching (5 minutes)
   * - No question data loaded (faster than full detail)
   * - Response time: < 100ms (typical)
   *
   * Use Cases:
   * - Pre-start assessment information display
   * - Assessment selection page
   * - Quick overview before starting attempt
   *
   * @route GET /api/v1/assessments/:id/preview
   * @auth JWT Required
   * @param id - UUID of the assessment to preview
   * @param user - Authenticated user (from JWT)
   * @returns Assessment preview without questions
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {NotFoundException} If assessment not found
   * @throws {ForbiddenException} If user doesn't have access
   * @throws {UnauthorizedException} If JWT token is invalid
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```
   * GET /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/preview
   * ```
   */
  @Get(':id/preview')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 100, ttl: 60000 } }) // 100 requests per minute
  @ApiOperation({
    summary: 'Get assessment preview (without questions)',
    description:
      'Retrieves a lightweight preview of an assessment containing only essential ' +
      'information needed before starting an attempt. Does not include questions.\n\n' +
      '**Returns:**\n' +
      '- Title, description, instruction\n' +
      '- Duration in minutes\n' +
      '- Total questions count\n' +
      '- Passing score percentage\n' +
      '- Category, type, difficulty level\n' +
      '- Maximum attempts allowed\n\n' +
      '**Authorization:**\n' +
      '- **Admin**: Can preview any assessment across all organizations\n' +
      '- **Member**: Can preview assessments in their organizations\n' +
      '- **Student**: Can preview only published and active assessments\n\n' +
      '**Performance:**\n' +
      '- Optimized query with selective field loading\n' +
      '- Response caching (5 minutes)\n' +
      '- No question data loaded (faster than full detail endpoint)\n' +
      '- Response time: < 100ms for typical requests\n\n' +
      '**Use Cases:**\n' +
      '- Pre-start assessment information display\n' +
      '- Assessment selection page\n' +
      '- Quick overview before starting attempt',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the assessment to preview',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
    type: String,
  })
  @ApiOkResponse({
    description: 'Assessment preview retrieved successfully',
    type: AssessmentPreviewResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment preview retrieved successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          title: 'JavaScript Fundamentals Assessment',
          description:
            'A comprehensive assessment covering JavaScript fundamentals.',
          durationMinutes: 60,
          totalQuestions: 25,
          passingScore: 70,
          instruction: 'Please read each question carefully before answering.',
          category: 'technical',
          assessmentType: 'mcq',
          difficultyLevel: 'medium',
          maxAttempts: 3,
        },
        metadata: {
          timestamp: '2024-01-15T10:30:00.000Z',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid UUID format',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid assessment ID format. Please provide a valid UUID.',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/invalid-id/preview',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication token is missing or invalid',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/preview',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'User does not have permission to preview this assessment',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message:
          'This assessment is not available. It may be unpublished or inactive.',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/preview',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Assessment not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Assessment with ID 550e8400-e29b-41d4-a716-446655440000 not found',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/preview',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while retrieving assessment preview. Please try again later.',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/preview',
      },
    },
  })
  @ApiTooManyRequestsResponse({
    description: 'Too many requests',
    schema: {
      example: {
        success: false,
        statusCode: 429,
        message: 'Too many requests, please try again later',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/preview',
      },
    },
  })
  async getAssessmentPreview(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<AssessmentPreviewResponseDto>> {
    this.logger.log(
      `[getAssessmentPreview] User ${user.sub} (role: ${user.role}) requesting preview for assessment ${id}`,
    );

    try {
      const preview = await this.assessmentService.getAssessmentPreview(
        id,
        user,
      );

      return ResponseHandler.success(preview, {
        message: 'Assessment preview retrieved successfully',
      });
    } catch (error: unknown) {
      // Re-throw known exceptions (they're already properly formatted)
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[getAssessmentPreview] Failed to retrieve assessment preview ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving assessment preview. Please try again later.',
      );
    }
  }

  /**
   * Check if student can take assessment
   *
   * Comprehensive eligibility check that validates multiple criteria:
   * - User is a student
   * - Assessment exists and is accessible
   * - Student's organization matches assessment's organization
   * - Assessment is published and active
   * - Schedule constraints (scheduled start/end dates)
   * - Maximum attempts limit
   * - Prerequisites (if configured in metadata)
   *
   * Returns a clear eligibility status with a descriptive reason if ineligible.
   *
   * Performance:
   * - Optimized queries with selective field loading
   * - Efficient attempt counting
   * - Response caching (1 minute - shorter due to dynamic nature)
   * - Response time: < 100ms (typical)
   *
   * Use Cases:
   * - Pre-attempt validation before starting assessment
   * - Assessment availability check
   * - User-friendly error messaging
   *
   * @route GET /api/v1/assessments/:id/eligibility
   * @auth JWT Required (Student role only)
   * @param id - UUID of the assessment to check
   * @param user - Authenticated user (from JWT, must be a student)
   * @returns Eligibility status with reason if ineligible
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {ForbiddenException} If user is not a student
   * @throws {NotFoundException} If assessment not found
   * @throws {UnauthorizedException} If JWT token is invalid
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```
   * GET /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/eligibility
   * ```
   */
  @Get(':id/eligibility')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STUDENT) // Only students can access this endpoint
  @Throttle({ default: { limit: 100, ttl: 60000 } }) // 100 requests per minute
  @ApiOperation({
    summary: 'Check if student can take assessment',
    description:
      'Comprehensive eligibility check that validates multiple criteria to determine ' +
      'if a student can take an assessment.\n\n' +
      '**Checks Performed:**\n' +
      '1. User is a student\n' +
      '2. Assessment exists and is accessible\n' +
      "3. Student's organization matches assessment's organization\n" +
      '4. Assessment is published and active\n' +
      '5. Schedule constraints (scheduled start/end dates)\n' +
      '6. Maximum attempts limit\n' +
      '7. Prerequisites (if configured in metadata)\n\n' +
      '**Response:**\n' +
      '- `canTake`: Boolean indicating eligibility\n' +
      '- `reason`: Descriptive reason if ineligible (only present when canTake is false)\n\n' +
      '**Performance:**\n' +
      '- Optimized queries with selective field loading\n' +
      '- Efficient attempt counting\n' +
      '- Response caching (1 minute)\n' +
      '- Response time: < 100ms for typical requests\n\n' +
      '**Use Cases:**\n' +
      '- Pre-attempt validation before starting assessment\n' +
      '- Assessment availability check\n' +
      '- User-friendly error messaging',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the assessment to check eligibility for',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
    type: String,
  })
  @ApiOkResponse({
    description: 'Eligibility check completed successfully',
    type: AssessmentEligibilityResponseDto,
    schema: {
      examples: {
        eligible: {
          summary: 'Student is eligible',
          value: {
            success: true,
            statusCode: 200,
            message: 'Eligibility check completed successfully',
            data: {
              canTake: true,
              reason: null,
            },
            metadata: {
              timestamp: '2024-01-15T10:30:00.000Z',
            },
          },
        },
        notEligibleMaxAttempts: {
          summary: 'Student exceeded max attempts',
          value: {
            success: true,
            statusCode: 200,
            message: 'Eligibility check completed successfully',
            data: {
              canTake: false,
              reason: 'You have reached the maximum number of attempts (3).',
            },
            metadata: {
              timestamp: '2024-01-15T10:30:00.000Z',
            },
          },
        },
        notEligibleSchedule: {
          summary: 'Assessment not yet started',
          value: {
            success: true,
            statusCode: 200,
            message: 'Eligibility check completed successfully',
            data: {
              canTake: false,
              reason:
                'This assessment is scheduled to start on 2024-02-01T00:00:00.000Z.',
            },
            metadata: {
              timestamp: '2024-01-15T10:30:00.000Z',
            },
          },
        },
        notEligiblePrerequisites: {
          summary: 'Prerequisites not met',
          value: {
            success: true,
            statusCode: 200,
            message: 'Eligibility check completed successfully',
            data: {
              canTake: false,
              reason:
                'You must complete and pass the prerequisite assessment(s) before taking this assessment.',
            },
            metadata: {
              timestamp: '2024-01-15T10:30:00.000Z',
            },
          },
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid UUID format',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid assessment ID format. Please provide a valid UUID.',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/invalid-id/eligibility',
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication token is missing or invalid',
    schema: {
      example: {
        success: false,
        statusCode: 401,
        message: 'Authentication token is required',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/eligibility',
      },
    },
  })
  @ApiForbiddenResponse({
    description: 'User is not a student',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        message: 'This endpoint is only available for students',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/eligibility',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Assessment not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Assessment with ID 550e8400-e29b-41d4-a716-446655440000 not found',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/eligibility',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while checking assessment eligibility. Please try again later.',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/eligibility',
      },
    },
  })
  @ApiTooManyRequestsResponse({
    description: 'Too many requests',
    schema: {
      example: {
        success: false,
        statusCode: 429,
        message: 'Too many requests, please try again later',
        timestamp: '2024-01-15T10:30:00.000Z',
        path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/eligibility',
      },
    },
  })
  async checkAssessmentEligibility(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<AssessmentEligibilityResponseDto>> {
    this.logger.log(
      `[checkAssessmentEligibility] Student ${user.sub} checking eligibility for assessment ${id}`,
    );

    try {
      const eligibility =
        await this.assessmentService.checkAssessmentEligibility(id, user);

      return ResponseHandler.success(eligibility, {
        message: 'Eligibility check completed successfully',
      });
    } catch (error: unknown) {
      // Re-throw known exceptions (they're already properly formatted)
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[checkAssessmentEligibility] Failed to check eligibility for assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while checking assessment eligibility. Please try again later.',
      );
    }
  }

  /**
   * Get single assessment by ID with comprehensive statistics
   *
   * Retrieves detailed information about a specific assessment including:
   * - Complete assessment details
   * - Questions count
   * - Total attempts (all statuses)
   * - Completed and in-progress attempts
   * - Average score across completed attempts
   * - Highest and lowest scores
   * - Pass rate percentage
   * - Average time spent
   * - Unique students count
   *
   * Authorization is enforced based on user role:
   * - Admin: Can view any assessment
   * - Member: Can view assessments in their organizations
   * - Student: Can view only published assessments
   *
   * Response is cached for 10 minutes for optimal performance.
   *
   * @param id - UUID of the assessment to retrieve
   * @param user - JWT payload of the authenticated user
   * @returns Assessment details with comprehensive statistics
   *
   * @example
   * ```
   * GET /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000
   * ```
   */
  @Get(':id')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 100, ttl: 60000 } }) // 100 requests per minute
  @ApiOperation({
    summary: 'Get single assessment by ID with statistics',
    description:
      'Retrieves comprehensive details for a specific assessment including computed statistics. ' +
      'Provides insights into assessment performance, attempts, and student engagement.\n\n' +
      '**Authorization:**\n' +
      '- **Admin**: Can view any assessment across all organizations\n' +
      '- **Member**: Can view assessments in their organizations\n' +
      '- **Student**: Can view only published and active assessments\n\n' +
      '**Statistics Included:**\n' +
      '- Total questions count\n' +
      '- Total attempts (all statuses)\n' +
      '- Completed and in-progress attempts breakdown\n' +
      '- Average score across all completed attempts\n' +
      '- Highest and lowest scores achieved\n' +
      '- Pass rate percentage\n' +
      '- Average time spent by students\n' +
      '- Number of unique students who attempted\n\n' +
      '**Performance:**\n' +
      '- Response caching (10 minutes)\n' +
      '- Optimized parallel database queries\n' +
      '- Efficient statistics computation\n' +
      '- Response time: < 150ms for typical requests\n\n' +
      '**Use Cases:**\n' +
      '- Assessment detail page display\n' +
      '- Performance analytics dashboard\n' +
      '- Pre-start assessment preview for students\n' +
      '- Admin/Member assessment monitoring',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the assessment to retrieve',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
    type: String,
  })
  @ApiOkResponse({
    description: 'Assessment retrieved successfully with statistics',
    type: AssessmentDetailResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment retrieved successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          organizationId: '123e4567-e89b-12d3-a456-426614174000',
          domain: 'JavaScript',
          category: 'technical',
          createdBy: '789e4567-e89b-12d3-a456-426614174000',
          title: 'JavaScript Fundamentals Assessment',
          description: 'A comprehensive assessment covering JavaScript basics',
          slug: 'javascript-fundamentals-assessment',
          instruction: 'Read each question carefully',
          assessmentType: 'mcq',
          creationMethod: 'manual',
          difficultyLevel: 'medium',
          durationMinutes: 60,
          totalQuestions: 25,
          passingScore: 70,
          maxAttempts: 3,
          isPublished: true,
          isActive: true,
          scheduledStartAt: null,
          scheduledEndAt: null,
          settings: {
            allowReview: true,
            showResults: true,
            randomizeQuestions: false,
          },
          aiConfig: {},
          metadata: {
            tags: ['javascript', 'frontend', 'coding'],
            version: '1.0.0',
          },
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          statistics: {
            totalQuestions: 25,
            totalAttempts: 156,
            completedAttempts: 142,
            inProgressAttempts: 14,
            averageScore: 78.5,
            highestScore: 98.5,
            lowestScore: 42.0,
            passRate: 68.3,
            averageTimeSpent: 3420,
            uniqueStudents: 89,
          },
        },
        metadata: {
          timestamp: '2024-01-01T00:00:00.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000',
          duration: '145ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID format',
    schema: {
      examples: {
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Invalid assessment ID format. Please provide a valid UUID.',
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
    description: 'Forbidden - User does not have permission to view assessment',
    schema: {
      examples: {
        'Member accessing other org': {
          value: {
            success: false,
            statusCode: 403,
            message: 'You do not have permission to view this assessment.',
          },
        },
        'Student accessing unpublished': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'This assessment is not available. It may be unpublished or inactive.',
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
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Unexpected error occurred',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while retrieving the assessment. Please try again later.',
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
  async getAssessmentById(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<AssessmentDetailResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[GET /:id] User ${user.sub} (${user.email}, role: ${user.role}) retrieving assessment ${id}`,
    );

    try {
      // Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[GET /:id] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Get assessment with statistics
      const result = await this.assessmentService.getAssessmentById(id, user);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[GET /:id] Retrieved assessment ${id} with statistics in ${duration}ms for user ${user.sub}`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessment retrieved successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}`,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[GET /:id] Failed to retrieve assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving the assessment. Please try again later.',
      );
    }
  }

  /**
   * Get assessment questions with role-aware answer visibility
   *
   * Retrieves all questions for a specific assessment with optional inclusion of
   * correct answers for privileged roles. Supports sorting by order, difficulty,
   * or creation date.
   *
   * Authorization:
   * - Admin: Full access including correct answers
   * - Member: Access to assessments within their organizations (including answers)
   * - Student: Access only to published, active assessments without correct answers
   *
   * @param id - Assessment UUID
   * @param query - Query parameters controlling answer visibility and sorting
   * @param user - Authenticated user payload
   * @returns Collection of assessment questions
   */
  @Get(':id/questions')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 100, ttl: 60000 } })
  @ApiOperation({
    summary: 'List assessment questions (role-based answer visibility)',
    description:
      'Returns all questions for the specified assessment. Administrators and members can opt-in to include correct answers and grading metadata. ' +
      'Students always receive sanitized question data without correct answers.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the assessment whose questions should be retrieved',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
    type: String,
  })
  @ApiQuery({
    name: 'includeCorrectAnswers',
    required: false,
    type: Boolean,
    description:
      'Include correct answers and grading metadata. Only administrators and members can view correct answers.',
    example: false,
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: AssessmentQuestionSortField,
    description: 'Field used to sort questions',
    example: AssessmentQuestionSortField.ORDER,
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort direction',
    example: SortOrder.ASC,
  })
  @ApiOkResponse({
    description: 'Assessment questions retrieved successfully',
    type: GetAssessmentQuestionsResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment questions retrieved successfully',
        data: {
          questions: [
            {
              id: '650e8400-e29b-41d4-a716-446655440000',
              assessmentId: '550e8400-e29b-41d4-a716-446655440000',
              questionType: 'mcq_single',
              questionText:
                'Which keyword is used for block-scoped variables in JavaScript?',
              questionData: {
                options: [
                  { id: 'opt-1', text: 'var' },
                  { id: 'opt-2', text: 'let' },
                  { id: 'opt-3', text: 'const' },
                ],
              },
              points: 10,
              difficulty: 'medium',
              order: 1,
              timeLimit: 60,
              skillTags: ['javascript', 'variables'],
              isRequired: true,
              metadata: {
                source: 'internal',
              },
              createdAt: '2024-01-15T10:30:00.000Z',
              updatedAt: '2024-01-15T10:30:00.000Z',
            },
          ],
          count: 1,
        },
        metadata: {
          timestamp: '2024-01-15T10:30:00.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/questions',
          includeCorrectAnswers: false,
          sortBy: 'order',
          sortOrder: 'ASC',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid assessment ID or query parameter',
    schema: {
      examples: {
        'Invalid Assessment ID': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Invalid assessment ID format. Please provide a valid UUID.',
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
      'Forbidden - User does not have permission to view questions for this assessment',
    schema: {
      examples: {
        'Member Without Access': {
          value: {
            success: false,
            statusCode: 403,
            message: 'You do not have permission to view this assessment.',
          },
        },
        'Student Accessing Unpublished': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'This assessment is not available. It may be unpublished or inactive.',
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
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Unexpected error occurred',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while retrieving assessment questions. Please try again later.',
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
  async getAssessmentQuestions(
    @Param('id') id: string,
    @Query() query: GetAssessmentQuestionsQueryDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<GetAssessmentQuestionsResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[GET /:id/questions] User ${user.sub} (${user.email}, role: ${user.role}) retrieving questions for assessment ${id}`,
    );

    try {
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[GET /:id/questions] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.assessmentService.getAssessmentQuestions(
        id,
        query,
        user,
      );

      const duration = Date.now() - startTime;
      const normalizedSortBy =
        query?.sortBy ?? AssessmentQuestionSortField.ORDER;
      const normalizedSortOrder = query?.sortOrder ?? SortOrder.ASC;
      const includeCorrectAnswers =
        Boolean(query?.includeCorrectAnswers) &&
        (user.role === UserRole.ADMIN || user.role === UserRole.MEMBER);

      this.logger.log(
        `[GET /:id/questions] Retrieved ${result.count} question(s) for assessment ${id} in ${duration}ms`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessment questions retrieved successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}/questions`,
          includeCorrectAnswers,
          sortBy: normalizedSortBy,
          sortOrder: normalizedSortOrder,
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
        `[GET /:id/questions] Failed to retrieve questions for assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving assessment questions. Please try again later.',
      );
    }
  }

  /**
   * Publish an assessment
   *
   * Publishes a draft assessment making it available to students.
   * Performs comprehensive validation to ensure the assessment is complete and ready.
   *
   * Before publishing, the system validates:
   * - Assessment has at least 1 question
   * - All required fields are filled (title, description, category, etc.)
   * - Questions are complete with proper data
   * - MCQ questions have correct answers defined
   * - Settings are valid (duration, passing score, max attempts)
   * - Duration is reasonable (1-1440 minutes)
   * - Passing score is valid (0-100)
   *
   * On successful publish:
   * - Sets isPublished = true and isActive = true
   * - Generates public URL for API access
   * - Creates shareable link for students
   * - Invalidates relevant caches
   * - Records publish timestamp
   *
   * Authorization:
   * - Admin: Can publish any assessment
   * - Member: Can publish assessments in their organizations
   * - Student: Not allowed
   *
   * @param id - UUID of the assessment to publish
   * @param user - JWT payload of the authenticated user
   * @returns Published assessment with public URLs
   *
   * @example
   * ```
   * POST /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/publish
   * ```
   */
  @Post(':id/publish')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can publish
  @Throttle({ default: { limit: 20, ttl: 60000 } }) // 20 requests per minute
  @ApiOperation({
    summary: 'Publish an assessment',
    description:
      'Publishes a draft assessment making it available to students. ' +
      'Performs comprehensive validation before publishing to ensure completeness.\n\n' +
      '**Authorization:**\n' +
      '- **Admin**: Can publish any assessment across all organizations\n' +
      '- **Member**: Can publish assessments in their organizations\n' +
      '- **Student**: Not allowed to publish assessments\n\n' +
      '**Validation Checks:**\n' +
      '- Assessment must exist and not be already published\n' +
      '- Must have at least 1 question\n' +
      '- All required fields must be filled (title, description, category, type, difficulty)\n' +
      '- Questions must be complete with text and data\n' +
      '- MCQ questions must have correct answers defined\n' +
      '- Duration must be between 1 and 1440 minutes\n' +
      '- Passing score must be between 0 and 100\n' +
      '- Max attempts must be at least 1\n' +
      '- Settings must be valid (if present)\n\n' +
      '**On Success:**\n' +
      '- Sets `isPublished = true` and `isActive = true`\n' +
      '- Generates public URL for API access\n' +
      '- Creates shareable link for students to take assessment\n' +
      '- Invalidates relevant caches\n' +
      '- Records publish timestamp\n\n' +
      '**Use Cases:**\n' +
      '- Publishing a completed draft assessment\n' +
      '- Making assessment available to students\n' +
      '- Generating shareable links for distribution\n' +
      '- Quality control before student access',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the assessment to publish',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
    type: String,
  })
  @ApiOkResponse({
    description: 'Assessment published successfully with public URLs',
    type: PublishAssessmentResponseDto,
    schema: {
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment published successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          organizationId: '123e4567-e89b-12d3-a456-426614174000',
          domain: 'JavaScript',
          category: 'technical',
          createdBy: '789e4567-e89b-12d3-a456-426614174000',
          title: 'JavaScript Fundamentals Assessment',
          description: 'A comprehensive assessment covering JavaScript basics',
          slug: 'javascript-fundamentals-assessment',
          instruction: 'Read each question carefully',
          assessmentType: 'mcq',
          creationMethod: 'manual',
          difficultyLevel: 'medium',
          durationMinutes: 60,
          totalQuestions: 25,
          passingScore: 70,
          maxAttempts: 3,
          isPublished: true,
          isActive: true,
          scheduledStartAt: null,
          scheduledEndAt: null,
          settings: {
            allowReview: true,
            showResults: true,
          },
          aiConfig: {},
          metadata: {
            tags: ['javascript', 'frontend'],
            version: '1.0.0',
          },
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-15T10:30:00.000Z',
          publicUrl:
            'https://api.example.com/assessments/javascript-fundamentals-assessment',
          shareableLink:
            'https://app.example.com/take-assessment/javascript-fundamentals-assessment',
          publishedAt: '2024-01-15T10:30:00.000Z',
          questionCount: 25,
        },
        metadata: {
          timestamp: '2024-01-15T10:30:00.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/publish',
          duration: '187ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Validation failed',
    schema: {
      examples: {
        'Invalid UUID': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Invalid assessment ID format. Please provide a valid UUID.',
          },
        },
        'Missing questions': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Cannot publish assessment. Please fix the following issues:\n' +
              '- Assessment must have at least 1 question before publishing',
          },
        },
        'Incomplete questions': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Cannot publish assessment. Please fix the following issues:\n' +
              '- 3 question(s) are incomplete. All questions must have text and data before publishing.\n' +
              '- 2 MCQ question(s) do not have correct answers defined.',
          },
        },
        'Invalid fields': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'Cannot publish assessment. Please fix the following issues:\n' +
              '- Title is required\n' +
              '- Description is required\n' +
              '- Duration must be at least 1 minute\n' +
              '- Passing score must be between 0 and 100',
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
    description: 'Forbidden - User does not have permission',
    schema: {
      examples: {
        'Member accessing other org': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to publish this assessment. You can only publish assessments in your organization.',
          },
        },
        'Student attempting publish': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to publish assessments. Only administrators and members can publish assessments.',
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
    description: 'Conflict - Assessment already published',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'This assessment is already published. Use the update endpoint to modify published assessments.',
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
          'An unexpected error occurred while publishing the assessment. Please try again later.',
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
  async publishAssessment(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<PublishAssessmentResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /:id/publish] User ${user.sub} (${user.email}, role: ${user.role}) attempting to publish assessment ${id}`,
    );

    try {
      // Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[POST /:id/publish] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Publish assessment with comprehensive validation
      const result = await this.assessmentService.publishAssessment(id, user);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /:id/publish] Assessment ${id} published successfully in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessment published successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}/publish`,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      // Re-throw known exceptions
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
        `[POST /:id/publish] Failed to publish assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while publishing the assessment. Please try again later.',
      );
    }
  }

  /**
   * Unpublish an assessment
   *
   * Unpublishes a published assessment making it draft again.
   * Performs comprehensive safety checks and warns about active attempts.
   *
   * Safety checks performed:
   * - Checks for active attempts (students currently taking assessment)
   * - Reports completed attempts count (informational)
   * - Warns but allows unpublish even with active attempts
   * - Students with active attempts will immediately lose access
   *
   * On successful unpublish:
   * - Sets isPublished = false and isActive = false
   * - Reports number of affected active attempts
   * - Reports number of completed attempts
   * - Provides warning message if there are active attempts
   * - Invalidates relevant caches
   * - Records unpublish timestamp
   *
   * Authorization:
   * - Admin: Can unpublish any assessment
   * - Member: Can unpublish assessments in their organizations
   * - Student: Not allowed
   *
   * @param id - UUID of the assessment to unpublish
   * @param user - JWT payload of the authenticated user
   * @returns Unpublished assessment with attempt statistics
   *
   * @example
   * ```
   * POST /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/unpublish
   * ```
   */
  @Post(':id/unpublish')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can unpublish
  @Throttle({ default: { limit: 20, ttl: 60000 } }) // 20 requests per minute
  @ApiOperation({
    summary: 'Unpublish an assessment',
    description:
      'Unpublishes a published assessment making it draft again. ' +
      'Performs safety checks and warns about active attempts.\n\n' +
      '**Authorization:**\n' +
      '- **Admin**: Can unpublish any assessment across all organizations\n' +
      '- **Member**: Can unpublish assessments in their organizations\n' +
      '- **Student**: Not allowed to unpublish assessments\n\n' +
      '**Safety Checks:**\n' +
      '- Assessment must exist and be currently published\n' +
      '- Checks for active attempts (students currently taking the assessment)\n' +
      '- Checks for completed attempts (informational)\n' +
      '- Warns if there are active attempts but allows unpublish\n\n' +
      '**Important Warning:**\n' +
      '⚠️ If students are currently taking this assessment (active attempts), ' +
      'they will **immediately lose access** when you unpublish. ' +
      'The response will include a warning message with the count of affected students.\n\n' +
      '**On Success:**\n' +
      '- Sets `isPublished = false` and `isActive = false`\n' +
      '- Reports number of active attempts (will be affected)\n' +
      '- Reports number of completed attempts (remain in history)\n' +
      '- Provides warning message if there are active attempts\n' +
      '- Invalidates relevant caches\n' +
      '- Records unpublish timestamp\n\n' +
      '**Use Cases:**\n' +
      '- Temporarily removing assessment from student access\n' +
      '- Making changes to published assessment (unpublish, edit, republish)\n' +
      '- Retiring outdated assessments\n' +
      '- Emergency removal due to errors or security issues',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the assessment to unpublish',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
    type: String,
  })
  @ApiOkResponse({
    description: 'Assessment unpublished successfully with attempt statistics',
    type: UnpublishAssessmentResponseDto,
    schema: {
      examples: {
        'No active attempts': {
          value: {
            success: true,
            statusCode: 200,
            message: 'Assessment unpublished successfully',
            data: {
              id: '550e8400-e29b-41d4-a716-446655440000',
              organizationId: '123e4567-e89b-12d3-a456-426614174000',
              domain: 'JavaScript',
              category: 'technical',
              createdBy: '789e4567-e89b-12d3-a456-426614174000',
              title: 'JavaScript Fundamentals Assessment',
              description:
                'A comprehensive assessment covering JavaScript basics',
              slug: 'javascript-fundamentals-assessment',
              assessmentType: 'mcq',
              difficultyLevel: 'medium',
              durationMinutes: 60,
              totalQuestions: 25,
              passingScore: 70,
              maxAttempts: 3,
              isPublished: false,
              isActive: false,
              createdAt: '2024-01-01T00:00:00.000Z',
              updatedAt: '2024-01-15T10:30:00.000Z',
              unpublishedAt: '2024-01-15T10:30:00.000Z',
              activeAttemptsCount: 0,
              completedAttemptsCount: 45,
              warningMessage: null,
            },
            metadata: {
              timestamp: '2024-01-15T10:30:00.000Z',
              path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/unpublish',
              duration: '156ms',
            },
          },
        },
        'With active attempts': {
          value: {
            success: true,
            statusCode: 200,
            message: 'Assessment unpublished successfully',
            data: {
              id: '550e8400-e29b-41d4-a716-446655440000',
              title: 'JavaScript Fundamentals Assessment',
              isPublished: false,
              isActive: false,
              unpublishedAt: '2024-01-15T10:30:00.000Z',
              activeAttemptsCount: 3,
              completedAttemptsCount: 45,
              warningMessage:
                'Warning: 3 students are currently taking this assessment. They will lose access immediately.',
            },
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
        message: 'Invalid assessment ID format. Please provide a valid UUID.',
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
    description: 'Forbidden - User does not have permission',
    schema: {
      examples: {
        'Member accessing other org': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to unpublish this assessment. You can only unpublish assessments in your organization.',
          },
        },
        'Student attempting unpublish': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to unpublish assessments. Only administrators and members can unpublish assessments.',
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
    description: 'Conflict - Assessment already unpublished',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message: 'This assessment is already in draft status (unpublished).',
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
          'An unexpected error occurred while unpublishing the assessment. Please try again later.',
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
  async unpublishAssessment(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<UnpublishAssessmentResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /:id/unpublish] User ${user.sub} (${user.email}, role: ${user.role}) attempting to unpublish assessment ${id}`,
    );

    try {
      // Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[POST /:id/unpublish] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Unpublish assessment with safety checks
      const result = await this.assessmentService.unpublishAssessment(id, user);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /:id/unpublish] Assessment ${id} unpublished successfully in ${duration}ms by user ${user.sub} (active attempts: ${result.activeAttemptsCount})`,
      );

      // Build appropriate message based on active attempts
      let message = 'Assessment unpublished successfully';
      if (result.activeAttemptsCount > 0) {
        message += `. ${result.warningMessage}`;
      }

      return ResponseHandler.success(result, {
        message,
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}/unpublish`,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      // Re-throw known exceptions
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
        `[POST /:id/unpublish] Failed to unpublish assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while unpublishing the assessment. Please try again later.',
      );
    }
  }

  /**
   * ========================================
   * ACTIVATE ASSESSMENT
   * ========================================
   * POST /api/v1/assessments/:id/activate
   *
   * Activates an assessment, making it available for student attempts.
   * This endpoint can be used to re-activate previously deactivated assessments
   * or activate assessments created in an inactive state.
   *
   * Key Features:
   * - Works on both published and unpublished assessments
   * - Sets isActive to true without modifying isPublished status
   * - Provides clear status messages based on publish state
   * - Role-based access control (admin and member only)
   * - Comprehensive validation and error handling
   * - Atomic database transaction
   * - Cache invalidation
   * - Detailed logging
   *
   * Authorization:
   * - Admin: Can activate any assessment
   * - Member: Can activate assessments in their organizations
   * - Student: Not allowed
   *
   * Success Response (200):
   * - Activated assessment details
   * - Activation timestamp
   * - Current publish and active status
   * - Contextual status message
   *
   * Error Responses:
   * - 400: Invalid UUID format
   * - 401: Authentication required
   * - 403: Insufficient permissions
   * - 404: Assessment not found
   * - 409: Assessment already active
   * - 429: Rate limit exceeded
   * - 500: Internal server error
   */
  @Post(':id/activate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can activate assessments
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Activate assessment',
    description: `
Activates an assessment, making it available for student attempts.

**Key Features:**
- Can activate both published and unpublished assessments
- Sets isActive to true without modifying isPublished status
- Provides contextual status messages
- Atomic operation with transaction support
- Invalidates relevant caches

**Authorization:**
- **Admin**: Can activate any assessment
- **Member**: Can activate assessments in their organizations
- **Student**: Not allowed (403 Forbidden)

**Use Cases:**
- Re-activate a previously deactivated assessment
- Activate an assessment created in inactive state
- Enable student attempts for testing purposes

**Important Notes:**
- Assessment must not be already active (409 Conflict)
- Operation is performed in a database transaction
- Relevant caches are invalidated automatically
- Detailed logging for monitoring and debugging

**Status Messages:**
- If published: "Assessment is now active and available for student attempts."
- If unpublished: "Assessment is now active but not published. It can be accessed directly but is not publicly listed."
    `,
  })
  @ApiParam({
    name: 'id',
    description: 'Assessment UUID',
    type: 'string',
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Assessment activated successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Assessment activated successfully',
        },
        data: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
            },
            title: {
              type: 'string',
              example: 'JavaScript Fundamentals Assessment',
            },
            description: {
              type: 'string',
              example: 'Comprehensive assessment of JavaScript basics',
            },
            slug: {
              type: 'string',
              example: 'javascript-fundamentals-assessment',
            },
            category: { type: 'string', example: 'technical' },
            assessmentType: { type: 'string', example: 'skill_test' },
            difficultyLevel: { type: 'string', example: 'intermediate' },
            durationMinutes: { type: 'number', example: 60 },
            totalQuestions: { type: 'number', example: 25 },
            passingScore: { type: 'number', example: 70 },
            maxAttempts: { type: 'number', example: 3 },
            isPublished: { type: 'boolean', example: true },
            isActive: { type: 'boolean', example: true },
            activatedAt: {
              type: 'string',
              example: '2024-01-15T10:30:00.000Z',
            },
            statusMessage: {
              type: 'string',
              example:
                'Assessment is now active and available for student attempts.',
            },
            createdAt: { type: 'string', example: '2024-01-01T00:00:00.000Z' },
            updatedAt: { type: 'string', example: '2024-01-15T10:30:00.000Z' },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-01-15T10:30:00.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/activate',
            },
            duration: { type: 'string', example: '145ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment activated successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          title: 'JavaScript Fundamentals Assessment',
          description: 'Comprehensive assessment covering JavaScript basics',
          slug: 'javascript-fundamentals-assessment',
          category: 'technical',
          assessmentType: 'skill_test',
          difficultyLevel: 'intermediate',
          durationMinutes: 60,
          totalQuestions: 25,
          passingScore: 70,
          maxAttempts: 3,
          isPublished: true,
          isActive: true,
          activatedAt: '2024-01-15T10:30:00.000Z',
          statusMessage:
            'Assessment is now active and available for student attempts.',
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-15T10:30:00.000Z',
        },
        metadata: {
          timestamp: '2024-01-15T10:30:00.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/activate',
          duration: '145ms',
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
        message: 'Invalid assessment ID format. Please provide a valid UUID.',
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
        'Student role': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to activate assessments. Only administrators and members can activate assessments.',
          },
        },
        'Not organization member': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to activate this assessment. You can only activate assessments in your organization.',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Assessment not found',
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
    description: 'Conflict - Assessment already active',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'This assessment is already active and available for student attempts.',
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
          'An unexpected error occurred while activating the assessment. Please try again later.',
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
  async activateAssessment(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<ActivateAssessmentResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /:id/activate] User ${user.sub} (${user.email}, role: ${user.role}) attempting to activate assessment ${id}`,
    );

    try {
      // Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[POST /:id/activate] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Activate assessment with validation
      const result = await this.assessmentService.activateAssessment(id, user);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /:id/activate] Assessment ${id} activated successfully in ${duration}ms by user ${user.sub} (published: ${result.isPublished})`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessment activated successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}/activate`,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `[POST /:id/activate] Failed to activate assessment ${id} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      // Handle unexpected errors
      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[POST /:id/activate] Unexpected error activating assessment ${id} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while activating the assessment. Please try again later.',
      );
    }
  }

  /**
   * ========================================
   * DEACTIVATE ASSESSMENT
   * ========================================
   * POST /api/v1/assessments/:id/deactivate
   *
   * Deactivates an assessment, preventing new student attempts while preserving the publish state.
   * Ideal for temporary maintenance windows or controlled access scenarios.
   *
   * Key Features:
   * - Works with both published and unpublished assessments
   * - Sets isActive to false without modifying isPublished
   * - Provides contextual messaging based on publish state
   * - Comprehensive validation, authorization, and logging
   * - Atomic transaction with cache invalidation
   *
   * Error Responses:
   * - 400: Invalid UUID format
   * - 401: Authentication required
   * - 403: Insufficient permissions
   * - 404: Assessment not found
   * - 409: Assessment already inactive
   * - 429: Rate limit exceeded
   * - 500: Internal server error
   */
  @Post(':id/deactivate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can deactivate assessments
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Deactivate assessment',
    description: `
Deactivates an assessment, preventing students from starting new attempts while leaving existing publish state unchanged.

**Key Features:**
- Sets \`isActive\` to false without altering \`isPublished\`
- Provides contextual status messages for published/unpublished assessments
- Uses atomic transaction with cache invalidation
- Comprehensive validation and logging

**Authorization:**
- **Admin**: Can deactivate any assessment
- **Member**: Can deactivate assessments in their organizations
- **Student**: Not allowed (403 Forbidden)

**Typical Use Cases:**
- Temporarily pause an assessment for maintenance
- Restrict new attempts during evaluation periods
- Control access for unpublished assessments used internally
    `,
  })
  @ApiParam({
    name: 'id',
    description: 'Assessment UUID',
    type: 'string',
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Assessment deactivated successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Assessment deactivated successfully',
        },
        data: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
            },
            title: {
              type: 'string',
              example: 'JavaScript Fundamentals Assessment',
            },
            description: {
              type: 'string',
              example: 'Comprehensive assessment covering JavaScript basics',
            },
            slug: {
              type: 'string',
              example: 'javascript-fundamentals-assessment',
            },
            isPublished: { type: 'boolean', example: true },
            isActive: { type: 'boolean', example: false },
            deactivatedAt: {
              type: 'string',
              example: '2024-02-01T08:45:00.000Z',
            },
            statusMessage: {
              type: 'string',
              example:
                'Assessment is now inactive but remains published. Students cannot start new attempts until it is reactivated.',
            },
            updatedAt: { type: 'string', example: '2024-02-01T08:45:00.000Z' },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-02-01T08:45:00.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/deactivate',
            },
            duration: { type: 'string', example: '132ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment deactivated successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          title: 'JavaScript Fundamentals Assessment',
          isPublished: true,
          isActive: false,
          deactivatedAt: '2024-02-01T08:45:00.000Z',
          statusMessage:
            'Assessment is now inactive but remains published. Students cannot start new attempts until it is reactivated.',
          updatedAt: '2024-02-01T08:45:00.000Z',
        },
        metadata: {
          timestamp: '2024-02-01T08:45:00.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/deactivate',
          duration: '132ms',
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
        message: 'Invalid assessment ID format. Please provide a valid UUID.',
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
        'Student role': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to deactivate assessments. Only administrators and members can deactivate assessments.',
          },
        },
        'Not organization member': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to deactivate this assessment. You can only deactivate assessments in your organization.',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Assessment not found',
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
    description: 'Conflict - Assessment already inactive',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message:
          'This assessment is already inactive. Reactivate it to allow new attempts.',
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
          'An unexpected error occurred while deactivating the assessment. Please try again later.',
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
  async deactivateAssessment(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<DeactivateAssessmentResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /:id/deactivate] User ${user.sub} (${user.email}, role: ${user.role}) attempting to deactivate assessment ${id}`,
    );

    try {
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[POST /:id/deactivate] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.assessmentService.deactivateAssessment(
        id,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /:id/deactivate] Assessment ${id} deactivated successfully in ${duration}ms by user ${user.sub} (published: ${result.isPublished})`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessment deactivated successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}/deactivate`,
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
          `[POST /:id/deactivate] Failed to deactivate assessment ${id} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[POST /:id/deactivate] Unexpected error deactivating assessment ${id} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while deactivating the assessment. Please try again later.',
      );
    }
  }

  /**
   * ========================================
   * UPDATE ASSESSMENT SETTINGS
   * ========================================
   * PATCH /api/v1/assessments/:id/settings
   *
   * Updates assessment settings such as proctoring, randomization, review options, and time limits.
   * This endpoint focuses solely on the settings payload and preserves the rest of the assessment.
   *
   * Features:
   * - Partial settings update with JSON merge semantics
   * - Validation via DTO to ensure safe ranges and boolean flags
   * - Detailed swagger documentation and examples
   * - Role-based access control (admin/member)
   * - Transactional update with cache invalidation
   */
  @Patch(':id/settings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MEMBER) // Only admin and member can update settings
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary: 'Update assessment settings',
    description: `
Updates assessment configuration options such as proctoring, randomization, review access, and time limits.

**Key Features:**
- Supports partial updates (only send fields that need to change)
- Merges provided settings with existing configuration
- Validates each setting for type and allowed range
- Logs all operations for audit purposes

**Authorization:**
- **Admin**: Can update settings for any assessment
- **Member**: Can update settings for assessments they created
- **Student**: Not allowed (403 Forbidden)

**Settings Fields:** allowReview, showResults, randomizeQuestions, randomizeOptions, timeLimit, allowPause, requireFullScreen, allowTabSwitch, proctoringEnabled
    `,
  })
  @ApiParam({
    name: 'id',
    description: 'Assessment UUID',
    type: 'string',
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({
    description:
      'Assessment settings payload. Only include fields that need to change.',
    type: AssessmentSettingsDto,
    examples: {
      basic: {
        summary: 'Toggle review and randomization',
        value: {
          allowReview: true,
          showResults: false,
          randomizeQuestions: true,
        },
      },
      proctoring: {
        summary: 'Enable proctoring for high-stakes assessment',
        value: {
          proctoringEnabled: true,
          requireFullScreen: true,
          allowTabSwitch: false,
        },
      },
      timeLimit: {
        summary: 'Override time limit',
        value: {
          timeLimit: 90,
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Assessment settings updated successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Assessment settings updated successfully',
        },
        data: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
            },
            settings: { $ref: getSchemaPath(AssessmentSettingsDto) },
            updatedAt: {
              type: 'string',
              example: '2024-02-01T09:15:00.000Z',
            },
            isPublished: { type: 'boolean', example: true },
            isActive: { type: 'boolean', example: false },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-02-01T09:15:05.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/settings',
            },
            duration: { type: 'string', example: '118ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment settings updated successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          settings: {
            allowReview: true,
            showResults: false,
            randomizeQuestions: true,
            randomizeOptions: true,
            timeLimit: 90,
            allowPause: false,
            requireFullScreen: true,
            allowTabSwitch: false,
            proctoringEnabled: true,
          },
          updatedAt: '2024-02-01T09:15:00.000Z',
          isPublished: true,
          isActive: false,
        },
        metadata: {
          timestamp: '2024-02-01T09:15:05.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/settings',
          duration: '118ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid payload or UUID format',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'Invalid assessment ID format. Please provide a valid UUID.',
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
        'Student role': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to update assessment settings. Only administrators and members can update settings.',
          },
        },
        'Not creator': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to update this assessment. You can only update assessments you created for your organization.',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Assessment not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Assessment with ID 550e8400-e29b-41d4-a716-446655440000 not found',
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
          'An unexpected error occurred while updating assessment settings. Please try again later.',
      },
    },
  })
  async updateAssessmentSettings(
    @Param('id') id: string,
    @Body() settingsDto: AssessmentSettingsDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<UpdateAssessmentSettingsResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[PATCH /:id/settings] User ${user.sub} (${user.email}, role: ${user.role}) attempting to update settings for assessment ${id}`,
    );

    try {
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[PATCH /:id/settings] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.assessmentService.updateAssessmentSettings(
        id,
        settingsDto,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[PATCH /:id/settings] Assessment ${id} settings updated successfully in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessment settings updated successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}/settings`,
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
          `[PATCH /:id/settings] Failed to update settings for assessment ${id} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[PATCH /:id/settings] Unexpected error updating settings for assessment ${id} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while updating assessment settings. Please try again later.',
      );
    }
  }

  /**
   * ========================================
   * UPDATE ASSESSMENT SCHEDULE
   * ========================================
   * PATCH /api/v1/assessments/:id/schedule
   *
   * Updates the scheduling window for an assessment (start/end timestamps). Supports clearing
   * existing schedule by passing null values. Validates chronology to prevent invalid windows.
   */
  @Patch(':id/schedule')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary: 'Update assessment schedule (start/end)',
    description: `
Updates the start and/or end schedule for an assessment. Supports partial updates and clearing the schedule by providing null values.

**Key Features:**
- Accepts ISO 8601 strings or null to clear values
- Validates that end date occurs after start date
- Preserves other assessment fields
- Transactional update with cache invalidation

**Authorization:**
- **Admin**: Can update schedule for any assessment
- **Member**: Can update schedule for assessments they created
- **Student**: Not allowed (403 Forbidden)
    `,
  })
  @ApiParam({
    name: 'id',
    description: 'Assessment UUID',
    type: 'string',
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({
    description:
      'Schedule payload. Provide ISO 8601 strings for new dates or null to clear existing schedule.',
    type: UpdateAssessmentScheduleDto,
    examples: {
      setWindow: {
        summary: 'Set scheduling window',
        value: {
          scheduledStartAt: '2024-03-01T09:00:00.000Z',
          scheduledEndAt: '2024-03-15T17:00:00.000Z',
        },
      },
      startOnly: {
        summary: 'Set start only (no end)',
        value: {
          scheduledStartAt: '2024-03-01T09:00:00.000Z',
        },
      },
      clearSchedule: {
        summary: 'Clear existing schedule',
        value: {
          scheduledStartAt: null,
          scheduledEndAt: null,
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Assessment schedule updated successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Assessment schedule updated successfully',
        },
        data: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              example: '550e8400-e29b-41d4-a716-446655440000',
            },
            scheduledStartAt: {
              type: 'string',
              nullable: true,
              example: '2024-03-01T09:00:00.000Z',
            },
            scheduledEndAt: {
              type: 'string',
              nullable: true,
              example: '2024-03-15T17:00:00.000Z',
            },
            updatedAt: {
              type: 'string',
              example: '2024-02-10T11:45:00.000Z',
            },
            isPublished: { type: 'boolean', example: true },
            isActive: { type: 'boolean', example: true },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-02-10T11:45:05.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/schedule',
            },
            duration: { type: 'string', example: '104ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 200,
        message: 'Assessment schedule updated successfully',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          scheduledStartAt: '2024-03-01T09:00:00.000Z',
          scheduledEndAt: '2024-03-15T17:00:00.000Z',
          updatedAt: '2024-02-10T11:45:00.000Z',
          isPublished: true,
          isActive: true,
        },
        metadata: {
          timestamp: '2024-02-10T11:45:05.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/schedule',
          duration: '104ms',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid UUID or schedule payload',
    schema: {
      example: {
        success: false,
        statusCode: 400,
        message: 'scheduledEndAt must be after scheduledStartAt.',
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
        'Student role': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to update assessment schedules. Only administrators and members can update schedules.',
          },
        },
        'Not creator': {
          value: {
            success: false,
            statusCode: 403,
            message:
              'You do not have permission to update this assessment. You can only update assessments you created for your organization.',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Assessment not found',
    schema: {
      example: {
        success: false,
        statusCode: 404,
        message:
          'Assessment with ID 550e8400-e29b-41d4-a716-446655440000 not found',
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
          'An unexpected error occurred while updating assessment schedule. Please try again later.',
      },
    },
  })
  async updateAssessmentSchedule(
    @Param('id') id: string,
    @Body() scheduleDto: UpdateAssessmentScheduleDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<UpdateAssessmentScheduleResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[PATCH /:id/schedule] User ${user.sub} (${user.email}, role: ${user.role}) attempting to update schedule for assessment ${id}`,
    );

    try {
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[PATCH /:id/schedule] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.assessmentService.updateAssessmentSchedule(
        id,
        scheduleDto,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[PATCH /:id/schedule] Assessment ${id} schedule updated successfully in ${duration}ms by user ${user.sub}`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessment schedule updated successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}/schedule`,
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
          `[PATCH /:id/schedule] Failed to update schedule for assessment ${id} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[PATCH /:id/schedule] Unexpected error updating schedule for assessment ${id} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while updating assessment schedule. Please try again later.',
      );
    }
  }

  /**
   * Reorder assessment questions
   *
   * Bulk updates the order of questions within an assessment. Only administrators
   * and authorized members can access this endpoint.
   *
   * @param id - Assessment UUID
   * @param body - Reorder instructions
   * @param user - Authenticated user payload
   * @returns Updated questions with their new order values
   */
  @Post(':id/questions/reorder')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary: 'Bulk reorder assessment questions',
    description:
      'Updates the order of multiple questions for the specified assessment. Each question must be referenced exactly once, and order values must be unique.',
  })
  @ApiBody({
    description:
      'Array of question reorder instructions. Each entry contains the question ID and its new order position.',
    type: ReorderAssessmentQuestionsRequestDto,
    examples: {
      Default: {
        value: {
          updates: [
            {
              questionId: '650e8400-e29b-41d4-a716-446655440000',
              order: 1,
            },
            {
              questionId: '650e8400-e29b-41d4-a716-446655440001',
              order: 2,
            },
            {
              questionId: '650e8400-e29b-41d4-a716-446655440002',
              order: 3,
            },
          ],
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Questions reordered successfully',
    type: ReorderAssessmentQuestionsResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid assessment ID or request payload',
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Invalid or missing JWT token',
  })
  @ApiForbiddenResponse({
    description:
      'Forbidden - User does not have permission to manage questions for this assessment',
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Assessment or questions do not exist',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Unexpected error occurred',
  })
  @ApiTooManyRequestsResponse({
    description: 'Too Many Requests - Rate limit exceeded',
  })
  async reorderAssessmentQuestions(
    @Param('id') id: string,
    @Body() body: ReorderAssessmentQuestionsRequestDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<ReorderAssessmentQuestionsResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /:id/questions/reorder] User ${user.sub} (${user.email}, role: ${user.role}) reordering questions for assessment ${id}`,
    );

    try {
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(
          `[POST /:id/questions/reorder] Invalid UUID format: ${id}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.assessmentService.reorderAssessmentQuestions(
        id,
        body,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /:id/questions/reorder] Reordered ${result.count} question(s) for assessment ${id} in ${duration}ms`,
      );

      return ResponseHandler.success(result, {
        message: 'Questions reordered successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: `/api/v1/assessments/${id}/questions/reorder`,
          count: result.count,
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
        `[POST /:id/questions/reorder] Failed to reorder questions for assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while reordering the questions. Please try again later.',
      );
    }
  }

  /**
   * Start a new assessment attempt
   *
   * Allows a student to start a new attempt for an assessment. This endpoint performs
   * comprehensive validation, eligibility checks, and creates a new attempt record.
   * Questions are returned randomized if configured in the assessment settings.
   *
   * Business Rules:
   * - Only students can start attempts
   * - Student must be eligible (published, active, within schedule, max attempts not exceeded)
   * - Assessment must have at least one question
   * - Questions are randomized if settings.randomizeQuestions is true
   * - MCQ options are randomized if settings.randomizeOptions is true
   * - Attempt number is auto-incremented based on previous attempts
   * - Start time is tracked for duration calculations
   *
   * Validation Steps:
   * 1. User must be a student
   * 2. Assessment must exist and be accessible
   * 3. Student's organization must match assessment's organization
   * 4. Assessment must be published and active
   * 5. Current time must be within scheduled window (if scheduled)
   * 6. Max attempts limit must not be exceeded
   * 7. Assessment must have at least one question
   *
   * Response:
   * - Attempt ID for tracking the attempt
   * - Questions array (randomized if configured)
   * - Metadata about randomization
   * - Duration limit information
   *
   * Edge Cases Handled:
   * - Concurrent attempt creation (transaction-based)
   * - Max attempts validation (counts completed/submitted attempts)
   * - Empty question list (throws error)
   * - Invalid assessment state (not published/inactive)
   * - Schedule constraints (before start or after end)
   * - Organization mismatch
   *
   * Rate Limiting:
   * - 10 requests per minute per user
   * - Prevents abuse and ensures fair usage
   *
   * @route POST /api/v1/assessments/:id/start
   * @auth JWT Required (Student role only)
   * @param id - UUID of the assessment to start
   * @param user - Authenticated user (from JWT, must be a student)
   * @returns Attempt details with questions (randomized if configured)
   * @throws {BadRequestException} If validation fails or assessment has no questions
   * @throws {ForbiddenException} If user is not a student or not eligible
   * @throws {NotFoundException} If assessment not found
   * @throws {ConflictException} If max attempts exceeded
   * @throws {UnauthorizedException} If JWT token is invalid
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```
   * POST /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/start
   * ```
   */
  @Post(':id/start')
  @Version('1')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.STUDENT) // Only students can start attempts
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @ApiOperation({
    summary: 'Start a new assessment attempt',
    description: `
Starts a new assessment attempt for the authenticated student. Performs comprehensive validation,
eligibility checks, and creates a new attempt record with randomized questions if configured.

**Key Features:**
- Validates eligibility (published, active, within schedule, max attempts)
- Creates attempt record with IN_PROGRESS status
- Returns questions (randomized if configured)
- Tracks start time for duration calculations
- Auto-increments attempt number

**Authorization:**
- **Student**: Can start attempts for assessments in their organization
- **Admin/Member**: Not allowed (403 Forbidden)

**Validation:**
- Assessment must exist and be accessible
- Assessment must be published and active
- Current time must be within scheduled window (if scheduled)
- Max attempts limit must not be exceeded
- Assessment must have at least one question

**Question Randomization:**
- Questions are randomized if \`settings.randomizeQuestions\` is true
- MCQ options are randomized if \`settings.randomizeOptions\` is true
- Randomization order is stored in attempt metadata for consistency
    `,
  })
  @ApiParam({
    name: 'id',
    description: 'Assessment UUID',
    type: 'string',
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiCreatedResponse({
    description: 'Assessment attempt started successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 201 },
        message: {
          type: 'string',
          example: 'Assessment attempt started successfully',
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
            attemptNumber: { type: 'number', example: 1, minimum: 1 },
            startedAt: {
              type: 'string',
              example: '2024-01-15T10:30:00.000Z',
              format: 'date-time',
            },
            questions: {
              type: 'array',
              items: { type: 'object' },
              description: 'Array of questions (randomized if configured)',
            },
            questionCount: { type: 'number', example: 25, minimum: 0 },
            durationMinutes: {
              type: 'number',
              nullable: true,
              example: 60,
            },
            questionsRandomized: { type: 'boolean', example: true },
            optionsRandomized: { type: 'boolean', example: false },
          },
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', example: '2024-01-15T10:30:05.000Z' },
            path: {
              type: 'string',
              example:
                '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/start',
            },
            duration: { type: 'string', example: '245ms' },
          },
        },
      },
      example: {
        success: true,
        statusCode: 201,
        message: 'Assessment attempt started successfully',
        data: {
          attemptId: '750e8400-e29b-41d4-a716-446655440000',
          assessmentId: '550e8400-e29b-41d4-a716-446655440000',
          attemptNumber: 1,
          startedAt: '2024-01-15T10:30:00.000Z',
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
          durationMinutes: 60,
          questionsRandomized: true,
          optionsRandomized: false,
        },
        metadata: {
          timestamp: '2024-01-15T10:30:05.000Z',
          path: '/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/start',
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
            message:
              'Invalid assessment ID format. Please provide a valid UUID.',
          },
        },
        'No questions': {
          value: {
            success: false,
            statusCode: 400,
            message:
              'This assessment has no questions. Please contact the administrator.',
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
    description: 'Forbidden - Insufficient permissions or not eligible',
    schema: {
      examples: {
        'Not a student': {
          value: {
            success: false,
            statusCode: 403,
            message: 'This endpoint is only available for students',
          },
        },
        'Not eligible': {
          value: {
            success: false,
            statusCode: 403,
            message: 'You have reached the maximum number of attempts (3).',
          },
        },
        'Not published': {
          value: {
            success: false,
            statusCode: 403,
            message: 'This assessment is not yet published.',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Not Found - Assessment not found',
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
    description: 'Conflict - Max attempts exceeded',
    schema: {
      example: {
        success: false,
        statusCode: 409,
        message: 'You have reached the maximum number of attempts (3).',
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
          'An unexpected error occurred while starting the assessment attempt. Please try again later.',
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
  async startAssessmentAttempt(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<CustomApiResponse<StartAssessmentAttemptResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /:id/start] Student ${user.sub} (${user.email}, role: ${user.role}) attempting to start assessment ${id}`,
    );

    try {
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[POST /:id/start] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      const result = await this.assessmentService.startAssessmentAttempt(
        id,
        user,
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /:id/start] Student ${user.sub} started attempt ${result.attemptId} for assessment ${id} in ${duration}ms (${result.questionCount} questions)`,
      );

      return ResponseHandler.success(result, {
        message: 'Assessment attempt started successfully',
        statusCode: HttpStatus.CREATED,
        metadata: {
          path: `/api/v1/assessments/${id}/start`,
          attemptId: result.attemptId,
          attemptNumber: result.attemptNumber,
          questionCount: result.questionCount,
          questionsRandomized: result.questionsRandomized,
          optionsRandomized: result.optionsRandomized,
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
          `[POST /:id/start] Failed to start attempt for assessment ${id} in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[POST /:id/start] Unexpected error starting attempt for assessment ${id} in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while starting the assessment attempt. Please try again later.',
      );
    }
  }
}
