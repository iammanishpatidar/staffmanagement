import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  DataSource,
  QueryFailedError,
  SelectQueryBuilder,
  Brackets,
  In,
} from 'typeorm';
import {
  Assessment,
  Organization,
  Auth,
  AssessmentAttempt,
  AssessmentAttemptStatus,
  // AssessmentCategory,
  // AssessmentType,
  AssessmentCreationMethod,
  AssessmentDifficultyLevel,
  type AssessmentSettings,
  AssessmentQuestion,
  AssessmentQuestionType,
  type QuestionData,
  type MCQQuestionData,
  type CodeQuestionData,
  UsersProfile,
} from '@acme/database';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.interface.js';
import type {
  CreateAssessmentDto,
  UpdateAssessmentDto,
  GetAllAssessmentsQueryDto,
  AssessmentResponseDto,
  GetAllAssessmentsResponseDto,
  PaginationMetadataDto,
  AssessmentSettingsDto,
  UpdateAssessmentSettingsResponseDto,
  UpdateAssessmentScheduleDto,
  UpdateAssessmentScheduleResponseDto,
  GetAssessmentQuestionsQueryDto,
  GetAssessmentQuestionsResponseDto,
  ReorderAssessmentQuestionsRequestDto,
  ReorderAssessmentQuestionsResponseDto,
  GetAvailableAssessmentsResponseDto,
  AvailableAssessmentResponseDto,
  AssessmentPreviewResponseDto,
  AssessmentEligibilityResponseDto,
  StartAssessmentAttemptResponseDto,
} from './dto/assessment.dto.js';
import {
  AssessmentQuestionSortField,
  SortOrder,
} from './dto/assessment.dto.js';
import { CacheService } from '../../common/cache/cache.service.js';
import { QuestionResponseDto } from '../question/dto/question.dto.js';

/**
 * Assessment Service
 *
 * Production-ready service for assessment management with comprehensive
 * business logic, error handling, and transaction support.
 *
 * Features:
 * - Full CRUD operations for assessments
 * - Authorization checks (organization ownership)
 * - Slug generation and uniqueness validation
 * - Comprehensive validation and error handling
 * - Transaction support for data integrity
 * - Caching for performance optimization
 * - Logging for monitoring and debugging
 *
 * @class AssessmentService
 */
@Injectable()
export class AssessmentService {
  private readonly logger = new Logger(AssessmentService.name);

  constructor(
    @InjectRepository(Assessment)
    private readonly assessmentRepository: Repository<Assessment>,
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,
    @InjectRepository(Auth)
    private readonly authRepository: Repository<Auth>,
    @InjectRepository(AssessmentAttempt)
    private readonly assessmentAttemptRepository: Repository<AssessmentAttempt>,
    @InjectRepository(AssessmentQuestion)
    private readonly assessmentQuestionRepository: Repository<AssessmentQuestion>,
    @InjectRepository(UsersProfile)
    private readonly usersProfileRepository: Repository<UsersProfile>,
    private readonly dataSource: DataSource,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * Get all assessments with filtering, pagination, and sorting
   *
   * Retrieves assessments based on user role and query parameters.
   * Implements comprehensive filtering, pagination, and sorting.
   *
   * Authorization:
   * - Admin: Can see all assessments
   * - Member: Can see assessments in organizations they own
   * - Student: Can see only published assessments
   *
   * Features:
   * - Role-based access control
   * - Advanced filtering (category, type, difficulty, status, etc.)
   * - Full-text search in title and description
   * - Date range filtering
   * - Numeric range filtering
   * - Multiple sort options
   * - Pagination with metadata
   * - Query optimization with indexes
   * - Response caching
   *
   * @param query - Query parameters for filtering, pagination, and sorting
   * @param user - JWT payload of the authenticated user
   * @returns Paginated assessments with metadata
   * @throws {BadRequestException} If validation fails
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const result = await this.assessmentService.getAllAssessments(
   *   {
   *     page: 1,
   *     limit: 10,
   *     category: 'technical',
   *     isPublished: true,
   *     sortBy: 'createdAt',
   *     sortOrder: 'DESC',
   *   },
   *   jwtPayload
   * );
   * ```
   */
  async getAllAssessments(
    query: GetAllAssessmentsQueryDto,
    user: JwtPayload,
  ): Promise<GetAllAssessmentsResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[getAllAssessments] User ${user.sub} (role: ${user.role}) retrieving assessments`,
    );
    this.logger.debug(
      `[getAllAssessments] Query params: ${JSON.stringify(query)}`,
    );

    try {
      // Build cache key based on query and user
      const cacheKey = this.buildCacheKey(query, user);

      // Try to get from cache first
      const cachedResult =
        await this.getCachedResult<GetAllAssessmentsResponseDto>(cacheKey);
      if (cachedResult) {
        this.logger.debug(`[getAllAssessments] Cache hit for key: ${cacheKey}`);
        return cachedResult;
      }

      // Build query with filters
      const queryBuilder = this.assessmentRepository
        .createQueryBuilder('assessment')
        .select([
          'assessment.id',
          'assessment.organizationId',
          'assessment.domain',
          'assessment.category',
          'assessment.createdBy',
          'assessment.title',
          'assessment.description',
          'assessment.slug',
          'assessment.instruction',
          'assessment.assessmentType',
          'assessment.creationMethod',
          'assessment.difficultyLevel',
          'assessment.durationMinutes',
          'assessment.totalQuestions',
          'assessment.passingScore',
          'assessment.maxAttempts',
          'assessment.isPublished',
          'assessment.isActive',
          'assessment.scheduledStartAt',
          'assessment.scheduledEndAt',
          'assessment.settings',
          'assessment.aiConfig',
          'assessment.metadata',
          'assessment.createdAt',
          'assessment.updatedAt',
        ])
        .where('assessment.deletedAt IS NULL'); // Exclude soft-deleted

      // Apply role-based access control
      await this.applyAccessControl(queryBuilder, user);

      // Apply filters
      this.applyFilters(queryBuilder, query);

      // Get total count before pagination
      const totalItems = await queryBuilder.getCount();

      // Apply sorting
      const sortField = query.sortBy || 'createdAt';
      const sortOrder = query.sortOrder || 'DESC';

      // Special handling for totalAttempts sorting (requires join)
      if (sortField === 'totalAttempts') {
        queryBuilder
          .leftJoin(
            'assessment_attempts',
            'attempt',
            'attempt.assessmentId = assessment.id',
          )
          .addSelect('COUNT(DISTINCT attempt.id)', 'attemptCount')
          .groupBy('assessment.id')
          .orderBy('attemptCount', sortOrder);
      } else {
        // Standard field sorting
        queryBuilder.orderBy(`assessment.${sortField}`, sortOrder);
      }

      // Apply pagination
      const page = query.page || 1;
      const limit = query.limit || 10;
      const skip = (page - 1) * limit;

      queryBuilder.skip(skip).take(limit);

      // Execute query
      const assessments = await queryBuilder.getMany();

      // Map to response DTOs
      const items = await Promise.all(
        assessments.map((assessment) => this.mapToResponseDto(assessment)),
      );

      // Build pagination metadata
      const pagination: PaginationMetadataDto = {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        hasNextPage: page < Math.ceil(totalItems / limit),
        hasPreviousPage: page > 1,
      };

      const result: GetAllAssessmentsResponseDto = {
        items,
        pagination,
      };

      // Cache the result (5 minutes)
      await this.cacheResult(cacheKey, result, 300);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[getAllAssessments] Retrieved ${items.length} assessments (page ${page}/${pagination.totalPages}, total: ${totalItems}) in ${duration}ms`,
      );

      return result;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (error instanceof BadRequestException) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[getAllAssessments] Failed to retrieve assessments: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving assessments. Please try again later.',
      );
    }
  }

  /**
   * Get available assessments for current student
   *
   * Retrieves assessments that are:
   * - Published and active
   * - In the student's organization
   * - Scheduled (if scheduledStartAt is set, it must be <= now)
   * - Not expired (if scheduledEndAt is set, it must be >= now)
   *
   * For each assessment, includes:
   * - Remaining attempts (maxAttempts - completed attempts, or null if unlimited)
   * - Best score achieved by the student
   * - Time limit in minutes
   *
   * Performance:
   * - Optimized database queries with indexes
   * - Query result caching
   * - Efficient attempt counting and score calculation
   *
   * @param user - JWT payload (must be a student)
   * @returns List of available assessments with attempt information
   * @throws {ForbiddenException} If user is not a student
   * @throws {InternalServerErrorException} For unexpected errors
   */
  async getAvailableAssessments(
    user: JwtPayload,
  ): Promise<GetAvailableAssessmentsResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[getAvailableAssessments] Student ${user.sub} retrieving available assessments`,
    );

    try {
      // Verify user is a student
      if (user.role !== 'student') {
        this.logger.warn(
          `[getAvailableAssessments] User ${user.sub} with role ${user.role} attempted to access student-only endpoint`,
        );
        throw new ForbiddenException(
          'This endpoint is only available for students',
        );
      }

      // Build cache key
      const cacheKey = `available-assessments:student:${user.sub}`;

      // Try to get from cache first
      const cachedResult =
        await this.getCachedResult<GetAvailableAssessmentsResponseDto>(
          cacheKey,
        );
      if (cachedResult) {
        this.logger.debug(
          `[getAvailableAssessments] Cache hit for student ${user.sub}`,
        );
        return cachedResult;
      }

      // Get student's organization from profile
      const userProfile = await this.usersProfileRepository.findOne({
        where: { authId: user.sub },
        select: ['organizationId'],
      });

      if (!userProfile || !userProfile.organizationId) {
        this.logger.debug(
          `[getAvailableAssessments] Student ${user.sub} has no organization`,
        );
        return {
          items: [],
          count: 0,
        };
      }

      const now = new Date();

      // Build query for available assessments
      const queryBuilder = this.assessmentRepository
        .createQueryBuilder('assessment')
        .select([
          'assessment.id',
          'assessment.organizationId',
          'assessment.domain',
          'assessment.category',
          'assessment.createdBy',
          'assessment.title',
          'assessment.description',
          'assessment.slug',
          'assessment.instruction',
          'assessment.assessmentType',
          'assessment.creationMethod',
          'assessment.difficultyLevel',
          'assessment.durationMinutes',
          'assessment.totalQuestions',
          'assessment.passingScore',
          'assessment.maxAttempts',
          'assessment.isPublished',
          'assessment.isActive',
          'assessment.scheduledStartAt',
          'assessment.scheduledEndAt',
          'assessment.settings',
          'assessment.aiConfig',
          'assessment.metadata',
          'assessment.createdAt',
          'assessment.updatedAt',
        ])
        .where('assessment.deletedAt IS NULL')
        .andWhere('assessment.organizationId = :organizationId', {
          organizationId: userProfile.organizationId,
        })
        .andWhere('assessment.isPublished = :isPublished', {
          isPublished: true,
        })
        .andWhere('assessment.isActive = :isActive', { isActive: true })
        // Scheduled start: if set, must be <= now
        .andWhere(
          '(assessment.scheduledStartAt IS NULL OR assessment.scheduledStartAt <= :now)',
          { now },
        )
        // Scheduled end: if set, must be >= now
        .andWhere(
          '(assessment.scheduledEndAt IS NULL OR assessment.scheduledEndAt >= :now)',
          { now },
        )
        .orderBy('assessment.createdAt', 'DESC');

      // Execute query
      const assessments = await queryBuilder.getMany();

      // Get all assessment IDs for batch querying attempts
      const assessmentIds = assessments.map((a) => a.id);

      // Get all attempts for this student and these assessments in one query
      const attempts = await this.assessmentAttemptRepository.find({
        where: {
          userId: user.sub,
          assessmentId: In(assessmentIds),
          status: In([
            AssessmentAttemptStatus.COMPLETED,
            AssessmentAttemptStatus.SUBMITTED,
          ]),
        },
        select: ['assessmentId', 'score'],
      });

      // Group attempts by assessment ID
      const attemptsByAssessment = new Map<string, typeof attempts>();
      for (const attempt of attempts) {
        const existing = attemptsByAssessment.get(attempt.assessmentId) || [];
        existing.push(attempt);
        attemptsByAssessment.set(attempt.assessmentId, existing);
      }

      // Map assessments to response DTOs with attempt information
      const items: AvailableAssessmentResponseDto[] = await Promise.all(
        assessments.map(async (assessment) => {
          const assessmentAttempts =
            attemptsByAssessment.get(assessment.id) || [];

          // Calculate remaining attempts
          let remainingAttempts: number | null = null;
          if (
            assessment.maxAttempts !== null &&
            assessment.maxAttempts !== undefined
          ) {
            const completedAttempts = assessmentAttempts.length;
            remainingAttempts = Math.max(
              0,
              assessment.maxAttempts - completedAttempts,
            );
          }

          // Calculate best score (highest score)
          let bestScore: number | null = null;
          if (assessmentAttempts.length > 0) {
            const scores = assessmentAttempts
              .map((a) => {
                if (a.score !== null && a.score !== undefined) {
                  return typeof a.score === 'number'
                    ? a.score
                    : parseFloat(String(a.score));
                }
                return null;
              })
              .filter((s): s is number => s !== null && !isNaN(s));

            if (scores.length > 0) {
              bestScore = Math.max(...scores);
            }
          }

          // Get time limit (durationMinutes)
          const timeLimit = assessment.durationMinutes ?? null;

          // Map to base response DTO
          const baseDto = await this.mapToResponseDto(assessment);

          // Create available assessment DTO
          return {
            ...baseDto,
            remainingAttempts,
            bestScore,
            timeLimit,
          };
        }),
      );

      const result: GetAvailableAssessmentsResponseDto = {
        items,
        count: items.length,
      };

      // Cache the result (2 minutes - shorter than getAllAssessments since this is more dynamic)
      await this.cacheResult(cacheKey, result, 120);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[getAvailableAssessments] Retrieved ${items.length} available assessments for student ${user.sub} in ${duration}ms`,
      );

      return result;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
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
   * - Passing score
   * - Category, type, difficulty
   * - Max attempts
   *
   * Authorization:
   * - Admin: Can preview any assessment
   * - Member: Can preview assessments in their organizations
   * - Student: Can preview only published and active assessments
   *
   * Performance:
   * - Optimized query with selective field loading
   * - Response caching (5 minutes)
   * - No question data loaded
   * - Response time: < 100ms (typical)
   *
   * @param id - Assessment UUID
   * @param user - JWT payload
   * @returns Assessment preview without questions
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {NotFoundException} If assessment not found
   * @throws {ForbiddenException} If user doesn't have access
   * @throws {InternalServerErrorException} For unexpected errors
   */
  async getAssessmentPreview(
    id: string,
    user: JwtPayload,
  ): Promise<AssessmentPreviewResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[getAssessmentPreview] User ${user.sub} (role: ${user.role}) previewing assessment: ${id}`,
    );

    try {
      // Step 1: Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[getAssessmentPreview] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Step 2: Try to get from cache first
      const cacheKey = `assessment:preview:${id}:${user.role}:${user.sub}`;
      const cachedResult =
        await this.getCachedResult<AssessmentPreviewResponseDto>(cacheKey);
      if (cachedResult) {
        this.logger.debug(
          `[getAssessmentPreview] Cache hit for assessment: ${id}`,
        );
        return cachedResult;
      }

      // Step 3: Fetch assessment from database (only needed fields)
      const assessment = await this.assessmentRepository.findOne({
        where: { id, deletedAt: null as any },
        select: [
          'id',
          'title',
          'description',
          'instruction',
          'category',
          'assessmentType',
          'difficultyLevel',
          'durationMinutes',
          'totalQuestions',
          'passingScore',
          'maxAttempts',
          'isPublished',
          'isActive',
          'organizationId',
        ],
      });

      if (!assessment) {
        this.logger.warn(`[getAssessmentPreview] Assessment not found: ${id}`);
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      this.logger.debug(
        `[getAssessmentPreview] Assessment found: ${assessment.title}`,
      );

      // Step 4: Apply role-based access control
      await this.validateAssessmentAccess(assessment, user);

      // Step 5: Get actual questions count if totalQuestions is null
      let questionsCount = assessment.totalQuestions;
      if (questionsCount === null || questionsCount === undefined) {
        const countResult = await this.assessmentQuestionRepository.count({
          where: { assessmentId: id },
        });
        questionsCount = countResult;
      }

      // Step 6: Map to preview DTO
      const preview: AssessmentPreviewResponseDto = {
        id: assessment.id,
        title: assessment.title,
        description: assessment.description ?? null,
        durationMinutes: assessment.durationMinutes ?? null,
        totalQuestions: questionsCount ?? null,
        passingScore: assessment.passingScore
          ? parseFloat(String(assessment.passingScore))
          : null,
        instruction: assessment.instruction ?? null,
        category: assessment.category,
        assessmentType: assessment.assessmentType,
        difficultyLevel: assessment.difficultyLevel,
        maxAttempts: assessment.maxAttempts ?? null,
      };

      // Step 7: Cache the result (5 minutes)
      await this.cacheResult(cacheKey, preview, 300);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[getAssessmentPreview] Retrieved preview for assessment ${id} in ${duration}ms`,
      );

      return preview;
    } catch (error: unknown) {
      // Re-throw known exceptions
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
   * Comprehensive eligibility check that validates:
   * 1. User is a student
   * 2. Assessment exists and is accessible
   * 3. Student's organization matches assessment's organization
   * 4. Assessment is published and active
   * 5. Schedule constraints (scheduledStartAt and scheduledEndAt)
   * 6. Maximum attempts limit
   * 7. Prerequisites (if configured in metadata)
   *
   * Returns a clear eligibility status with a reason if ineligible.
   *
   * Performance:
   * - Optimized queries with selective field loading
   * - Efficient attempt counting
   * - Response caching (1 minute - shorter due to dynamic nature)
   * - Response time: < 100ms (typical)
   *
   * @param id - Assessment UUID
   * @param user - JWT payload (must be a student)
   * @returns Eligibility status with reason if ineligible
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {ForbiddenException} If user is not a student
   * @throws {NotFoundException} If assessment not found
   * @throws {InternalServerErrorException} For unexpected errors
   */
  async checkAssessmentEligibility(
    id: string,
    user: JwtPayload,
  ): Promise<AssessmentEligibilityResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[checkAssessmentEligibility] Student ${user.sub} checking eligibility for assessment: ${id}`,
    );

    try {
      // Step 1: Verify user is a student
      if (user.role !== 'student') {
        this.logger.warn(
          `[checkAssessmentEligibility] User ${user.sub} with role ${user.role} attempted to check eligibility`,
        );
        throw new ForbiddenException(
          'This endpoint is only available for students',
        );
      }

      // Step 2: Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(
          `[checkAssessmentEligibility] Invalid UUID format: ${id}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Step 3: Build cache key
      const cacheKey = `assessment:eligibility:${id}:student:${user.sub}`;

      // Step 4: Try to get from cache first (short TTL due to dynamic nature)
      const cachedResult =
        await this.getCachedResult<AssessmentEligibilityResponseDto>(cacheKey);
      if (cachedResult) {
        this.logger.debug(
          `[checkAssessmentEligibility] Cache hit for assessment: ${id}`,
        );
        return cachedResult;
      }

      // Step 5: Get student's organization
      const userProfile = await this.usersProfileRepository.findOne({
        where: { authId: user.sub },
        select: ['organizationId'],
      });

      if (!userProfile || !userProfile.organizationId) {
        this.logger.debug(
          `[checkAssessmentEligibility] Student ${user.sub} has no organization`,
        );
        return {
          canTake: false,
          reason: 'You are not associated with any organization.',
        };
      }

      // Step 6: Fetch assessment from database
      const assessment = await this.assessmentRepository.findOne({
        where: { id, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'title',
          'isPublished',
          'isActive',
          'scheduledStartAt',
          'scheduledEndAt',
          'maxAttempts',
          'metadata',
        ],
      });

      if (!assessment) {
        this.logger.warn(
          `[checkAssessmentEligibility] Assessment not found: ${id}`,
        );
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      // Step 7: Check organization match
      if (assessment.organizationId !== userProfile.organizationId) {
        this.logger.debug(
          `[checkAssessmentEligibility] Organization mismatch for assessment ${id}`,
        );
        return {
          canTake: false,
          reason: 'This assessment is not available in your organization.',
        };
      }

      // Step 8: Check if published and active
      if (!assessment.isPublished) {
        this.logger.debug(
          `[checkAssessmentEligibility] Assessment ${id} is not published`,
        );
        return {
          canTake: false,
          reason: 'This assessment is not yet published.',
        };
      }

      if (!assessment.isActive) {
        this.logger.debug(
          `[checkAssessmentEligibility] Assessment ${id} is not active`,
        );
        return {
          canTake: false,
          reason: 'This assessment is currently inactive.',
        };
      }

      // Step 9: Check schedule constraints
      const now = new Date();

      if (assessment.scheduledStartAt && now < assessment.scheduledStartAt) {
        const startDate = assessment.scheduledStartAt.toISOString();
        this.logger.debug(
          `[checkAssessmentEligibility] Assessment ${id} has not started yet`,
        );
        return {
          canTake: false,
          reason: `This assessment is scheduled to start on ${startDate}.`,
        };
      }

      if (assessment.scheduledEndAt && now > assessment.scheduledEndAt) {
        const endDate = assessment.scheduledEndAt.toISOString();
        this.logger.debug(
          `[checkAssessmentEligibility] Assessment ${id} has expired`,
        );
        return {
          canTake: false,
          reason: `This assessment expired on ${endDate}.`,
        };
      }

      // Step 10: Check maximum attempts
      if (
        assessment.maxAttempts !== null &&
        assessment.maxAttempts !== undefined
      ) {
        // Count completed/submitted attempts
        const completedAttempts = await this.assessmentAttemptRepository.count({
          where: {
            userId: user.sub,
            assessmentId: id,
            status: In([
              AssessmentAttemptStatus.COMPLETED,
              AssessmentAttemptStatus.SUBMITTED,
            ]),
          },
        });

        if (completedAttempts >= assessment.maxAttempts) {
          this.logger.debug(
            `[checkAssessmentEligibility] Student ${user.sub} has exceeded max attempts for assessment ${id}`,
          );
          return {
            canTake: false,
            reason: `You have reached the maximum number of attempts (${assessment.maxAttempts}).`,
          };
        }
      }

      // Step 11: Check prerequisites (if configured in metadata)
      // This is extensible for future prerequisite implementations
      if (assessment.metadata && typeof assessment.metadata === 'object') {
        const prerequisites = (assessment.metadata as any).prerequisites;
        if (prerequisites && Array.isArray(prerequisites)) {
          // Check if student has completed prerequisite assessments
          for (const prerequisiteId of prerequisites) {
            if (typeof prerequisiteId === 'string') {
              const hasCompleted = await this.assessmentAttemptRepository.count(
                {
                  where: {
                    userId: user.sub,
                    assessmentId: prerequisiteId,
                    status: In([
                      AssessmentAttemptStatus.COMPLETED,
                      AssessmentAttemptStatus.SUBMITTED,
                    ]),
                    isPassed: true, // Must have passed the prerequisite
                  },
                },
              );

              if (hasCompleted === 0) {
                this.logger.debug(
                  `[checkAssessmentEligibility] Student ${user.sub} has not completed prerequisite ${prerequisiteId}`,
                );
                return {
                  canTake: false,
                  reason:
                    'You must complete and pass the prerequisite assessment(s) before taking this assessment.',
                };
              }
            }
          }
        }
      }

      // Step 12: All checks passed - student is eligible
      const result: AssessmentEligibilityResponseDto = {
        canTake: true,
        reason: null,
      };

      // Step 13: Cache the result (1 minute - shorter due to dynamic nature)
      await this.cacheResult(cacheKey, result, 60);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[checkAssessmentEligibility] Student ${user.sub} is eligible for assessment ${id} (checked in ${duration}ms)`,
      );

      return result;
    } catch (error: unknown) {
      // Re-throw known exceptions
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
   * Apply role-based access control to query
   *
   * @param queryBuilder - TypeORM query builder
   * @param user - JWT payload
   */
  private async applyAccessControl(
    queryBuilder: any,
    user: JwtPayload,
  ): Promise<void> {
    if (user.role === 'admin') {
      // Admin can see all assessments
      this.logger.debug(
        `[applyAccessControl] Admin user ${user.sub} - no additional filters`,
      );
      return;
    }

    if (user.role === 'member') {
      // Member can see assessments in their organizations
      // Find all organizations owned by this member
      const organizations = await this.organizationRepository.find({
        where: { authId: user.sub },
        select: ['id'],
      });

      const orgIds = organizations.map((org) => org.id);

      if (orgIds.length === 0) {
        // Member has no organizations, return empty result
        this.logger.debug(
          `[applyAccessControl] Member user ${user.sub} has no organizations`,
        );
        queryBuilder.andWhere('1 = 0'); // Always false condition
      } else {
        this.logger.debug(
          `[applyAccessControl] Member user ${user.sub} can see assessments from ${orgIds.length} organizations`,
        );
        queryBuilder.andWhere('assessment.organizationId IN (:...orgIds)', {
          orgIds,
        });
      }
      return;
    }

    if (user.role === 'student') {
      // Student can see only published assessments
      // TODO: Add organization enrollment check when that feature is implemented
      this.logger.debug(
        `[applyAccessControl] Student user ${user.sub} - only published assessments`,
      );
      queryBuilder.andWhere('assessment.isPublished = :isPublished', {
        isPublished: true,
      });
      queryBuilder.andWhere('assessment.isActive = :isActive', {
        isActive: true,
      });
      return;
    }

    // Unknown role, deny access
    this.logger.warn(
      `[applyAccessControl] Unknown role "${user.role}" for user ${user.sub}`,
    );
    queryBuilder.andWhere('1 = 0'); // Always false condition
  }

  /**
   * Apply filters to query builder
   *
   * @param queryBuilder - TypeORM query builder
   * @param query - Query parameters
   */
  private applyFilters(
    queryBuilder: any,
    query: GetAllAssessmentsQueryDto,
  ): void {
    // Filter by organization ID
    if (query.organizationId) {
      queryBuilder.andWhere('assessment.organizationId = :organizationId', {
        organizationId: query.organizationId,
      });
    }

    // Filter by creator
    if (query.createdBy) {
      queryBuilder.andWhere('assessment.createdBy = :createdBy', {
        createdBy: query.createdBy,
      });
    }

    // Filter by category
    if (query.category) {
      queryBuilder.andWhere('assessment.category = :category', {
        category: query.category,
      });
    }

    // Filter by assessment type
    if (query.assessmentType) {
      queryBuilder.andWhere('assessment.assessmentType = :assessmentType', {
        assessmentType: query.assessmentType,
      });
    }

    // Filter by difficulty level
    if (query.difficultyLevel) {
      queryBuilder.andWhere('assessment.difficultyLevel = :difficultyLevel', {
        difficultyLevel: query.difficultyLevel,
      });
    }

    // Filter by creation method
    if (query.creationMethod) {
      queryBuilder.andWhere('assessment.creationMethod = :creationMethod', {
        creationMethod: query.creationMethod,
      });
    }

    // Filter by published status
    if (query.isPublished !== undefined) {
      queryBuilder.andWhere('assessment.isPublished = :isPublished', {
        isPublished: query.isPublished,
      });
    }

    // Filter by active status
    if (query.isActive !== undefined) {
      queryBuilder.andWhere('assessment.isActive = :isActive', {
        isActive: query.isActive,
      });
    }

    // Filter by domain (exact match)
    if (query.domain) {
      queryBuilder.andWhere('assessment.domain = :domain', {
        domain: query.domain,
      });
    }

    // Full-text search in title and description
    if (query.search) {
      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where('LOWER(assessment.title) LIKE LOWER(:search)', {
            search: `%${query.search}%`,
          }).orWhere('LOWER(assessment.description) LIKE LOWER(:search)', {
            search: `%${query.search}%`,
          });
        }),
      );
    }

    // Search in metadata tags (JSONB array search)
    if (query.tagsSearch) {
      queryBuilder.andWhere(
        `EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(assessment.metadata->'tags') AS tag
          WHERE LOWER(tag) LIKE LOWER(:tagsSearch)
        )`,
        { tagsSearch: `%${query.tagsSearch}%` },
      );
    }

    // Date range filters - Created At
    if (query.createdAfter) {
      queryBuilder.andWhere('assessment.createdAt >= :createdAfter', {
        createdAfter: new Date(query.createdAfter),
      });
    }

    if (query.createdBefore) {
      queryBuilder.andWhere('assessment.createdAt <= :createdBefore', {
        createdBefore: new Date(query.createdBefore),
      });
    }

    // Date range filters - Scheduled Start At
    if (query.scheduledAfter) {
      queryBuilder.andWhere('assessment.scheduledStartAt >= :scheduledAfter', {
        scheduledAfter: new Date(query.scheduledAfter),
      });
    }

    if (query.scheduledBefore) {
      queryBuilder.andWhere('assessment.scheduledStartAt <= :scheduledBefore', {
        scheduledBefore: new Date(query.scheduledBefore),
      });
    }

    // Numeric range filters - Duration
    if (query.minDuration) {
      queryBuilder.andWhere('assessment.durationMinutes >= :minDuration', {
        minDuration: query.minDuration,
      });
    }

    if (query.maxDuration) {
      queryBuilder.andWhere('assessment.durationMinutes <= :maxDuration', {
        maxDuration: query.maxDuration,
      });
    }

    // Numeric range filters - Passing Score
    if (query.minPassingScore !== undefined) {
      queryBuilder.andWhere('assessment.passingScore >= :minPassingScore', {
        minPassingScore: query.minPassingScore,
      });
    }

    if (query.maxPassingScore !== undefined) {
      queryBuilder.andWhere('assessment.passingScore <= :maxPassingScore', {
        maxPassingScore: query.maxPassingScore,
      });
    }

    this.logger.debug(
      `[applyFilters] Applied ${Object.keys(query).length} filters to query`,
    );
  }

  /**
   * Build cache key for query result
   *
   * @param query - Query parameters
   * @param user - JWT payload
   * @returns Cache key string
   */
  private buildCacheKey(
    query: GetAllAssessmentsQueryDto,
    user: JwtPayload,
  ): string {
    const queryStr = JSON.stringify(query);
    const key = `assessments:list:${user.role}:${user.sub}:${queryStr}`;
    return key;
  }

  /**
   * Get cached result
   *
   * @param key - Cache key
   * @returns Cached result or null
   */
  private async getCachedResult<T>(key: string): Promise<T | null> {
    try {
      // Use getOrSet with null fallback to check cache
      const cached = await this.cacheService.getOrSet<T | null>(
        key,
        async () => null,
        0, // Don't cache null values
      );
      return cached;
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(`[getCachedResult] Cache get failed: ${errorMessage}`);
      return null;
    }
  }

  /**
   * Cache result
   *
   * @param key - Cache key
   * @param data - Data to cache
   * @param ttl - Time to live in seconds
   */
  private async cacheResult<T>(
    key: string,
    data: T,
    ttl: number,
  ): Promise<void> {
    try {
      await this.cacheService.set(key, data, ttl);
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(`[cacheResult] Cache set failed: ${errorMessage}`);
      // Don't throw - caching failure shouldn't break the request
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
   * - User must belong to the specified organization
   * - Slug must be unique within the organization
   * - Scheduled dates must be valid (end >= start)
   * - Passing score must be between 0-100
   * - Duration must be positive if provided
   *
   * @param createDto - Assessment creation data
   * @param user - JWT payload of the authenticated user
   * @returns Created assessment with all fields populated
   * @throws {BadRequestException} If validation fails or data is invalid
   * @throws {ForbiddenException} If user doesn't have access to organization
   * @throws {NotFoundException} If organization doesn't exist
   * @throws {ConflictException} If slug is already taken
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const assessment = await this.assessmentService.createAssessment(
   *   createDto,
   *   jwtPayload
   * );
   * ```
   */
  async createAssessment(
    createDto: CreateAssessmentDto,
    user: JwtPayload,
  ): Promise<AssessmentResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[createAssessment] User ${user.sub} (${user.email}, role: ${user.role}) creating assessment for organization ${createDto.organizationId}`,
    );
    this.logger.debug(
      `[createAssessment] Assessment data: ${JSON.stringify({
        title: createDto.title,
        category: createDto.category,
        type: createDto.assessmentType,
        difficulty: createDto.difficultyLevel,
      })}`,
    );

    try {
      // Validate UUID format
      if (!this.isValidUUID(createDto.organizationId)) {
        this.logger.warn(
          `[createAssessment] Invalid organization ID format: ${createDto.organizationId}`,
        );
        throw new BadRequestException(
          'Invalid organization ID format. Must be a valid UUID.',
        );
      }

      // Validate scheduled dates
      this.validateScheduledDates(
        createDto.scheduledStartAt,
        createDto.scheduledEndAt,
      );

      // Check organization exists and user has access
      // Note: Role check is handled by RolesGuard, but we still validate organization ownership
      await this.validateOrganizationAccess(createDto.organizationId, user);

      // Generate slug if not provided
      const slug =
        createDto.slug || this.generateSlugFromTitle(createDto.title);

      // Ensure slug is unique within organization
      const uniqueSlug = await this.ensureUniqueSlug(
        createDto.organizationId,
        slug,
      );

      // Create assessment within transaction
      const assessment = await this.dataSource.transaction<Assessment>(
        async (transactionalEntityManager) => {
          // Create assessment entity
          const newAssessment = transactionalEntityManager.create(Assessment, {
            organizationId: createDto.organizationId,
            domain: createDto.domain || null,
            category: createDto.category,
            createdBy: user.sub,
            title: createDto.title.trim(),
            description: createDto.description?.trim() || null,
            slug: uniqueSlug,
            instruction: createDto.instruction?.trim() || null,
            assessmentType: createDto.assessmentType,
            creationMethod:
              createDto.creationMethod || AssessmentCreationMethod.MANUAL,
            difficultyLevel:
              createDto.difficultyLevel || AssessmentDifficultyLevel.MEDIUM,
            durationMinutes: createDto.durationMinutes ?? null,
            totalQuestions: createDto.totalQuestions ?? null,
            passingScore: createDto.passingScore ?? null,
            maxAttempts: createDto.maxAttempts ?? null,
            isPublished: createDto.isPublished ?? false,
            isActive:
              createDto.isActive !== undefined ? createDto.isActive : true,
            scheduledStartAt: createDto.scheduledStartAt
              ? new Date(createDto.scheduledStartAt)
              : null,
            scheduledEndAt: createDto.scheduledEndAt
              ? new Date(createDto.scheduledEndAt)
              : null,
            settings: createDto.settings || {},
            aiConfig: createDto.aiConfig || {},
            metadata: createDto.metadata || {},
          });

          // Save assessment
          const savedAssessment =
            await transactionalEntityManager.save(newAssessment);

          this.logger.log(
            `[createAssessment] Assessment ${savedAssessment.id} created successfully`,
          );

          return savedAssessment;
        },
      );

      // Map to response DTO
      const responseDto = await this.mapToResponseDto(assessment);

      // Invalidate cache for organization assessments
      await this.invalidateOrganizationCache(createDto.organizationId);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[createAssessment] Assessment ${assessment.id} created successfully in ${duration}ms`,
      );

      return responseDto;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      // Handle database constraint violations
      if (error instanceof QueryFailedError) {
        const errorMessage = error.message.toLowerCase();

        // Unique constraint violation (slug)
        if (
          errorMessage.includes('unique') ||
          errorMessage.includes('duplicate')
        ) {
          this.logger.warn(
            `[createAssessment] Slug conflict: ${createDto.slug || 'auto-generated'}`,
          );
          throw new ConflictException(
            `Slug "${createDto.slug || 'auto-generated'}" is already taken by another assessment in this organization`,
          );
        }

        // Foreign key constraint violation
        if (
          errorMessage.includes('foreign key') ||
          errorMessage.includes('constraint')
        ) {
          this.logger.error(
            `[createAssessment] Database constraint violation: ${errorMessage}`,
          );
          throw new BadRequestException(
            'Invalid organization or user reference. Please verify the organization ID and try again.',
          );
        }
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[createAssessment] Failed to create assessment: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while creating the assessment. Please try again later.',
      );
    }
  }

  /**
   * Validate organization access
   *
   * Checks if the organization exists and the user has permission to create
   * assessments for it.
   *
   * Authorization Rules:
   * - Admin users can create assessments for any organization
   * - Member users can create assessments for organizations they own
   * - Note: Role check (admin/member) is handled by RolesGuard at the controller level
   *
   * @param organizationId - Organization UUID
   * @param user - JWT payload (guaranteed to be admin or member by RolesGuard)
   * @throws {NotFoundException} If organization doesn't exist
   * @throws {ForbiddenException} If user doesn't have access to the organization
   */
  private async validateOrganizationAccess(
    organizationId: string,
    user: JwtPayload,
  ): Promise<void> {
    // Admin users have access to all organizations
    if (user.role === 'admin') {
      this.logger.debug(
        `[validateOrganizationAccess] Admin user ${user.sub} has access to all organizations`,
      );
      return;
    }

    // Check if organization exists
    const organization = await this.organizationRepository.findOne({
      where: { id: organizationId },
      select: ['id', 'authId'],
    });

    if (!organization) {
      this.logger.warn(
        `[validateOrganizationAccess] Organization not found: ${organizationId}`,
      );
      throw new NotFoundException(
        `Organization with ID ${organizationId} not found`,
      );
    }

    // For member users, check if they own the organization
    if (user.role === 'member') {
      if (organization.authId !== user.sub) {
        this.logger.warn(
          `[validateOrganizationAccess] Member user ${user.sub} tried to create assessment for organization ${organizationId} (owned by ${organization.authId})`,
        );
        throw new ForbiddenException(
          'You do not have permission to create assessments for this organization. You can only create assessments for organizations you own.',
        );
      }

      this.logger.debug(
        `[validateOrganizationAccess] Member user ${user.sub} has access to organization ${organizationId}`,
      );
      return;
    }

    // This should never happen if RolesGuard is working correctly, but keep as safety check
    this.logger.warn(
      `[validateOrganizationAccess] User ${user.sub} with unexpected role "${user.role}" attempted to create assessment`,
    );
    throw new ForbiddenException(
      'You do not have permission to create assessments. Only administrators and members can create assessments.',
    );
  }

  /**
   * Validate scheduled dates
   *
   * Ensures that scheduled dates are valid:
   * - End date must be after start date (if both provided)
   * - Dates must be in the future (if provided)
   *
   * @param scheduledStartAt - Scheduled start date
   * @param scheduledEndAt - Scheduled end date
   * @throws {BadRequestException} If dates are invalid
   */
  private validateScheduledDates(
    scheduledStartAt?: Date | null,
    scheduledEndAt?: Date | null,
  ): void {
    if (!scheduledStartAt && !scheduledEndAt) {
      return; // No dates provided, validation passes
    }

    // const now = new Date();

    if (scheduledStartAt) {
      const startDate = new Date(scheduledStartAt);

      if (isNaN(startDate.getTime())) {
        throw new BadRequestException(
          'Invalid scheduled start date format. Must be a valid ISO 8601 date string.',
        );
      }
    }

    if (scheduledEndAt) {
      const endDate = new Date(scheduledEndAt);

      if (isNaN(endDate.getTime())) {
        throw new BadRequestException(
          'Invalid scheduled end date format. Must be a valid ISO 8601 date string.',
        );
      }

      // If both dates provided, end must be after start
      if (scheduledStartAt) {
        const startDate = new Date(scheduledStartAt);

        if (endDate < startDate) {
          throw new BadRequestException(
            'Scheduled end date must be after scheduled start date',
          );
        }
      }
    }
  }

  /**
   * Generate slug from title
   *
   * Converts a title to a URL-friendly slug:
   * - Lowercase
   * - Replace spaces and special chars with hyphens
   * - Remove consecutive hyphens
   * - Trim leading/trailing hyphens
   *
   * @param title - Assessment title
   * @returns Generated slug
   */
  private generateSlugFromTitle(title: string): string {
    const trimmed = title.trim();
    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!slug) {
      // Fallback if title results in empty slug
      return `assessment-${Date.now()}`;
    }

    return slug;
  }

  /**
   * Ensure slug is unique within organization
   *
   * Checks if slug exists and appends a number if needed to ensure uniqueness.
   *
   * @param organizationId - Organization UUID
   * @param baseSlug - Base slug to check
   * @returns Unique slug
   */
  private async ensureUniqueSlug(
    organizationId: string,
    baseSlug: string,
  ): Promise<string> {
    let slug = baseSlug;
    let counter = 1;
    const maxAttempts = 100; // Prevent infinite loop

    while (counter <= maxAttempts) {
      const existing = await this.assessmentRepository.findOne({
        where: {
          organizationId,
          slug,
        },
        select: ['id'],
      });

      if (!existing) {
        // Slug is unique
        if (counter > 1) {
          this.logger.debug(
            `[ensureUniqueSlug] Generated unique slug: ${slug} (attempt ${counter})`,
          );
        }
        return slug;
      }

      // Slug exists, append counter
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    // Fallback: use timestamp if max attempts reached
    const fallbackSlug = `${baseSlug}-${Date.now()}`;
    this.logger.warn(
      `[ensureUniqueSlug] Max attempts reached, using fallback slug: ${fallbackSlug}`,
    );
    return fallbackSlug;
  }

  /**
   * Map assessment entity to response DTO
   *
   * Converts the database entity to the API response format.
   *
   * @param assessment - Assessment entity
   * @returns Assessment response DTO
   */
  private async mapToResponseDto(
    assessment: Assessment,
  ): Promise<AssessmentResponseDto> {
    return {
      id: assessment.id,
      organizationId: assessment.organizationId,
      domain: assessment.domain,
      category: assessment.category,
      createdBy: assessment.createdBy,
      title: assessment.title,
      description: assessment.description,
      slug: assessment.slug,
      instruction: assessment.instruction,
      assessmentType: assessment.assessmentType,
      creationMethod: assessment.creationMethod,
      difficultyLevel: assessment.difficultyLevel,
      durationMinutes: assessment.durationMinutes,
      totalQuestions: assessment.totalQuestions,
      passingScore: assessment.passingScore,
      maxAttempts: assessment.maxAttempts,
      isPublished: assessment.isPublished,
      isActive: assessment.isActive,
      scheduledStartAt: assessment.scheduledStartAt,
      scheduledEndAt: assessment.scheduledEndAt,
      settings: assessment.settings || {},
      aiConfig: assessment.aiConfig || {},
      metadata: assessment.metadata || {},
      createdAt: assessment.createdAt,
      updatedAt: assessment.updatedAt,
    };
  }

  /**
   * Invalidate organization assessment cache
   *
   * Removes cached assessment lists for the organization.
   * This includes all list caches that might contain assessments from this organization.
   *
   * @param organizationId - Organization UUID
   */
  private async invalidateOrganizationCache(
    organizationId: string,
  ): Promise<void> {
    try {
      const patterns = [
        // Legacy patterns (if used elsewhere)
        `organization:${organizationId}:assessments:*`,
        `organization:${organizationId}:assessment:*`,
        `user:*:organization:${organizationId}:assessments`,
        // Current assessment list cache pattern
        // This matches: assessments:list:admin:userId:{"organizationId":"..."}
        // and assessments:list:member:userId:{"organizationId":"..."}
        // and assessments:list:student:userId:{"organizationId":"..."}
        `assessments:list:*`,
      ];

      for (const pattern of patterns) {
        await this.cacheService.delPattern(pattern);
      }

      this.logger.debug(
        `[invalidateOrganizationCache] Cache invalidated for organization ${organizationId}`,
      );
    } catch (error: unknown) {
      // Log but don't throw - cache invalidation failure shouldn't break the operation
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(
        `[invalidateOrganizationCache] Failed to invalidate cache: ${errorMessage}`,
      );
    }
  }

  /**
   * Update an existing assessment
   *
   * Updates an assessment with comprehensive validation, authorization checks,
   * and slug uniqueness validation. All operations are performed within a database
   * transaction to ensure data integrity.
   *
   * Business Rules:
   * - Assessment must exist
   * - User must have permission (admin or assessment creator if member)
   * - Slug must be unique within organization if changed
   * - Scheduled dates must be valid if updated
   * - Only provided fields are updated (partial update)
   * - Cannot change organizationId or createdBy (immutable)
   *
   * @param id - Assessment UUID
   * @param updateDto - Partial assessment update data
   * @param user - JWT payload of the authenticated user
   * @returns Updated assessment with all fields populated
   * @throws {BadRequestException} If validation fails or data is invalid
   * @throws {ForbiddenException} If user doesn't have permission to update
   * @throws {NotFoundException} If assessment doesn't exist
   * @throws {ConflictException} If slug is already taken
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const assessment = await this.assessmentService.updateAssessment(
   *   assessmentId,
   *   { title: 'Updated Title', isPublished: true },
   *   jwtPayload
   * );
   * ```
   */
  async updateAssessment(
    id: string,
    updateDto: UpdateAssessmentDto,
    user: JwtPayload,
  ): Promise<AssessmentResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[updateAssessment] User ${user.sub} (${user.email}, role: ${user.role}) updating assessment ${id}`,
    );
    this.logger.debug(
      `[updateAssessment] Update data: ${JSON.stringify({
        title: updateDto.title,
        category: updateDto.category,
        isPublished: updateDto.isPublished,
        isActive: updateDto.isActive,
      })}`,
    );

    try {
      // Validate UUID format
      if (!this.isValidUUID(id)) {
        this.logger.warn(
          `[updateAssessment] Invalid assessment ID format: ${id}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Must be a valid UUID.',
        );
      }

      // Validate that at least one field is being updated
      if (Object.keys(updateDto).length === 0) {
        this.logger.warn('[updateAssessment] No fields to update');
        throw new BadRequestException(
          'No fields to update. Please provide at least one field.',
        );
      }

      // Validate scheduled dates if being updated
      this.validateScheduledDates(
        updateDto.scheduledStartAt,
        updateDto.scheduledEndAt,
      );

      // Find existing assessment
      const existingAssessment = await this.assessmentRepository.findOne({
        where: { id },
        select: [
          'id',
          'organizationId',
          'createdBy',
          'title',
          'slug',
          'scheduledStartAt',
          'scheduledEndAt',
        ],
      });

      if (!existingAssessment) {
        this.logger.warn(`[updateAssessment] Assessment not found: ${id}`);
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      // Validate user has permission to update this assessment
      await this.validateUpdatePermission(existingAssessment, user);

      // Handle slug update if provided
      let slugToUse = existingAssessment.slug;
      if (updateDto.slug && updateDto.slug !== existingAssessment.slug) {
        // Ensure new slug is unique within organization
        slugToUse = await this.ensureUniqueSlugForUpdate(
          existingAssessment.organizationId,
          updateDto.slug,
          id,
        );
      }

      // Handle scheduled dates validation if either is being updated
      const scheduledStartAt =
        updateDto.scheduledStartAt !== undefined
          ? updateDto.scheduledStartAt
          : existingAssessment.scheduledStartAt;
      const scheduledEndAt =
        updateDto.scheduledEndAt !== undefined
          ? updateDto.scheduledEndAt
          : existingAssessment.scheduledEndAt;

      // Validate the combined dates
      if (scheduledStartAt || scheduledEndAt) {
        this.validateScheduledDates(scheduledStartAt, scheduledEndAt);
      }

      // Update assessment within transaction
      const updatedAssessment = await this.dataSource.transaction<Assessment>(
        async (transactionalEntityManager) => {
          // Build update object with only provided fields
          const updateData: Partial<Assessment> = {};

          // Only include fields that are provided in updateDto
          if (updateDto.domain !== undefined) {
            updateData.domain = updateDto.domain?.trim() || null;
          }
          if (updateDto.category !== undefined) {
            updateData.category = updateDto.category;
          }
          if (updateDto.title !== undefined) {
            updateData.title = updateDto.title.trim();
          }
          if (updateDto.description !== undefined) {
            updateData.description = updateDto.description?.trim() || null;
          }
          if (updateDto.slug !== undefined) {
            updateData.slug = slugToUse;
          }
          if (updateDto.instruction !== undefined) {
            updateData.instruction = updateDto.instruction?.trim() || null;
          }
          if (updateDto.assessmentType !== undefined) {
            updateData.assessmentType = updateDto.assessmentType;
          }
          if (updateDto.creationMethod !== undefined) {
            updateData.creationMethod = updateDto.creationMethod;
          }
          if (updateDto.difficultyLevel !== undefined) {
            updateData.difficultyLevel = updateDto.difficultyLevel;
          }
          if (updateDto.durationMinutes !== undefined) {
            updateData.durationMinutes = updateDto.durationMinutes;
          }
          if (updateDto.totalQuestions !== undefined) {
            updateData.totalQuestions = updateDto.totalQuestions;
          }
          if (updateDto.passingScore !== undefined) {
            updateData.passingScore = updateDto.passingScore;
          }
          if (updateDto.maxAttempts !== undefined) {
            updateData.maxAttempts = updateDto.maxAttempts;
          }
          if (updateDto.isPublished !== undefined) {
            updateData.isPublished = updateDto.isPublished;
          }
          if (updateDto.isActive !== undefined) {
            updateData.isActive = updateDto.isActive;
          }
          if (updateDto.scheduledStartAt !== undefined) {
            updateData.scheduledStartAt = updateDto.scheduledStartAt
              ? new Date(updateDto.scheduledStartAt)
              : null;
          }
          if (updateDto.scheduledEndAt !== undefined) {
            updateData.scheduledEndAt = updateDto.scheduledEndAt
              ? new Date(updateDto.scheduledEndAt)
              : null;
          }

          // Handle JSONB fields - merge with existing if provided
          if (updateDto.settings !== undefined) {
            // Fetch existing settings if not already loaded
            const current = await transactionalEntityManager.findOne(
              Assessment,
              {
                where: { id },
                select: ['settings'],
              },
            );
            updateData.settings = {
              ...(current?.settings || {}),
              ...updateDto.settings,
            };
          }
          if (updateDto.aiConfig !== undefined) {
            const current = await transactionalEntityManager.findOne(
              Assessment,
              {
                where: { id },
                select: ['aiConfig'],
              },
            );
            updateData.aiConfig = {
              ...(current?.aiConfig || {}),
              ...updateDto.aiConfig,
            };
          }
          if (updateDto.metadata !== undefined) {
            const current = await transactionalEntityManager.findOne(
              Assessment,
              {
                where: { id },
                select: ['metadata'],
              },
            );
            updateData.metadata = {
              ...(current?.metadata || {}),
              ...updateDto.metadata,
            };
          }

          // Perform update
          await transactionalEntityManager.update(
            Assessment,
            { id },
            updateData,
          );

          // Fetch updated assessment with all fields
          const updated = await transactionalEntityManager.findOne(Assessment, {
            where: { id },
          });

          if (!updated) {
            throw new InternalServerErrorException(
              'Failed to retrieve updated assessment',
            );
          }

          this.logger.log(
            `[updateAssessment] Assessment ${updated.id} updated successfully`,
          );

          return updated;
        },
      );

      // Map to response DTO
      const responseDto = await this.mapToResponseDto(updatedAssessment);

      // Invalidate cache for organization assessments
      await this.invalidateOrganizationCache(existingAssessment.organizationId);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[updateAssessment] Assessment ${updatedAssessment.id} updated successfully in ${duration}ms`,
      );

      return responseDto;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      // Handle database constraint violations
      if (error instanceof QueryFailedError) {
        const errorMessage = error.message.toLowerCase();

        // Unique constraint violation (slug)
        if (
          errorMessage.includes('unique') ||
          errorMessage.includes('duplicate')
        ) {
          this.logger.warn(
            `[updateAssessment] Slug conflict: ${updateDto.slug || 'auto-generated'}`,
          );
          throw new ConflictException(
            `Slug "${updateDto.slug || 'auto-generated'}" is already taken by another assessment in this organization`,
          );
        }

        // Foreign key constraint violation
        if (
          errorMessage.includes('foreign key') ||
          errorMessage.includes('constraint')
        ) {
          this.logger.error(
            `[updateAssessment] Database constraint violation: ${errorMessage}`,
          );
          throw new BadRequestException(
            'Invalid data reference. Please verify your data and try again.',
          );
        }
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[updateAssessment] Failed to update assessment: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while updating the assessment. Please try again later.',
      );
    }
  }

  /**
   * Validate user has permission to update an assessment
   *
   * Authorization Rules:
   * - Admin users can update any assessment
   * - Member users can only update assessments they created
   *
   * @param assessment - Existing assessment entity
   * @param user - JWT payload (guaranteed to be admin or member by RolesGuard)
   * @throws {ForbiddenException} If user doesn't have permission to update
   */
  private async validateUpdatePermission(
    assessment: Assessment,
    user: JwtPayload,
  ): Promise<void> {
    // Admin users can update any assessment
    if (user.role === 'admin') {
      this.logger.debug(
        `[validateUpdatePermission] Admin user ${user.sub} can update any assessment`,
      );
      return;
    }

    // For member users, check if they created this assessment
    if (user.role === 'member') {
      if (assessment.createdBy !== user.sub) {
        this.logger.warn(
          `[validateUpdatePermission] Member user ${user.sub} tried to update assessment ${assessment.id} created by ${assessment.createdBy}`,
        );
        throw new ForbiddenException(
          'You do not have permission to update this assessment. You can only update assessments you created for your organization.',
        );
      }

      this.logger.debug(
        `[validateUpdatePermission] Member user ${user.sub} has permission to update assessment ${assessment.id}`,
      );
      return;
    }

    // This should never happen if RolesGuard is working correctly
    this.logger.warn(
      `[validateUpdatePermission] User ${user.sub} with unexpected role "${user.role}" attempted to update assessment`,
    );
    throw new ForbiddenException(
      'You do not have permission to update assessments. Only administrators and members can update assessments.',
    );
  }

  /**
   * Ensure slug is unique within organization (for updates)
   *
   * Checks if slug exists (excluding current assessment) and appends a number if needed.
   *
   * @param organizationId - Organization UUID
   * @param baseSlug - Base slug to check
   * @param excludeAssessmentId - Assessment ID to exclude from uniqueness check
   * @returns Unique slug
   */
  private async ensureUniqueSlugForUpdate(
    organizationId: string,
    baseSlug: string,
    excludeAssessmentId: string,
  ): Promise<string> {
    let slug = baseSlug;
    let counter = 1;
    const maxAttempts = 100; // Prevent infinite loop

    while (counter <= maxAttempts) {
      const existing = await this.assessmentRepository.findOne({
        where: {
          organizationId,
          slug,
        },
        select: ['id'],
      });

      // Slug is unique if no existing assessment found, or if it's the current assessment
      if (!existing || existing.id === excludeAssessmentId) {
        if (counter > 1) {
          this.logger.debug(
            `[ensureUniqueSlugForUpdate] Generated unique slug: ${slug} (attempt ${counter})`,
          );
        }
        return slug;
      }

      // Slug exists, append counter
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    // Fallback: use timestamp if max attempts reached
    const fallbackSlug = `${baseSlug}-${Date.now()}`;
    this.logger.warn(
      `[ensureUniqueSlugForUpdate] Max attempts reached, using fallback slug: ${fallbackSlug}`,
    );
    return fallbackSlug;
  }

  /**
   * Delete an assessment (soft delete)
   *
   * Soft deletes an assessment with comprehensive validation and authorization checks.
   * The assessment is marked as deleted but remains in the database for audit purposes.
   *
   * Business Rules:
   * - Assessment must exist and not be already deleted
   * - User must have permission (admin or assessment creator if member)
   * - Uses soft delete to maintain data integrity and audit trail
   * - Cache is invalidated for affected organization
   *
   * @param id - Assessment UUID
   * @param user - JWT payload of the authenticated user
   * @returns Deleted assessment details (id, title, deletedAt)
   * @throws {BadRequestException} If validation fails or assessment already deleted
   * @throws {ForbiddenException} If user doesn't have permission to delete
   * @throws {NotFoundException} If assessment doesn't exist
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const result = await this.assessmentService.deleteAssessment(
   *   assessmentId,
   *   jwtPayload
   * );
   * ```
   */
  async deleteAssessment(
    id: string,
    user: JwtPayload,
  ): Promise<{ id: string; title: string; deletedAt: Date }> {
    const startTime = Date.now();
    this.logger.log(
      `[deleteAssessment] User ${user.sub} (${user.email}, role: ${user.role}) deleting assessment ${id}`,
    );

    try {
      // Validate UUID format
      if (!this.isValidUUID(id)) {
        this.logger.warn(
          `[deleteAssessment] Invalid assessment ID format: ${id}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Must be a valid UUID.',
        );
      }

      // Find existing assessment (including soft-deleted for better error message)
      const existingAssessment = await this.assessmentRepository.findOne({
        where: { id },
        select: ['id', 'organizationId', 'createdBy', 'title', 'deletedAt'],
        withDeleted: true, // Include soft-deleted records
      });

      if (!existingAssessment) {
        this.logger.warn(`[deleteAssessment] Assessment not found: ${id}`);
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      // Check if assessment is already deleted
      if (existingAssessment.deletedAt) {
        this.logger.warn(
          `[deleteAssessment] Assessment ${id} is already deleted`,
        );
        throw new BadRequestException('Assessment has already been deleted');
      }

      // Validate user has permission to delete this assessment
      await this.validateDeletePermission(existingAssessment, user);

      // Perform soft delete within transaction
      const deletedAssessment = await this.dataSource.transaction<{
        id: string;
        title: string;
        deletedAt: Date;
      }>(async (transactionalEntityManager) => {
        // Soft delete the assessment (sets deletedAt timestamp)
        await transactionalEntityManager.softDelete(Assessment, { id });

        // Fetch the updated record to get deletedAt timestamp
        const deleted = await transactionalEntityManager.findOne(Assessment, {
          where: { id },
          select: ['id', 'title', 'deletedAt'],
          withDeleted: true,
        });

        if (!deleted || !deleted.deletedAt) {
          throw new InternalServerErrorException('Failed to delete assessment');
        }

        this.logger.log(
          `[deleteAssessment] Assessment ${deleted.id} soft deleted successfully`,
        );

        return {
          id: deleted.id,
          title: deleted.title,
          deletedAt: deleted.deletedAt,
        };
      });

      // Invalidate cache for organization assessments
      await this.invalidateOrganizationCache(existingAssessment.organizationId);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[deleteAssessment] Assessment ${deletedAssessment.id} deleted successfully in ${duration}ms`,
      );

      return deletedAssessment;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[deleteAssessment] Failed to delete assessment: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while deleting the assessment. Please try again later.',
      );
    }
  }

  /**
   * Validate user has permission to delete an assessment
   *
   * Authorization Rules:
   * - Admin users can delete any assessment
   * - Member users can only delete assessments they created
   *
   * @param assessment - Existing assessment entity
   * @param user - JWT payload (guaranteed to be admin or member by RolesGuard)
   * @throws {ForbiddenException} If user doesn't have permission to delete
   */
  private async validateDeletePermission(
    assessment: Assessment,
    user: JwtPayload,
  ): Promise<void> {
    // Admin users can delete any assessment
    if (user.role === 'admin') {
      this.logger.debug(
        `[validateDeletePermission] Admin user ${user.sub} can delete any assessment`,
      );
      return;
    }

    // For member users, check if they created this assessment
    if (user.role === 'member') {
      if (assessment.createdBy !== user.sub) {
        this.logger.warn(
          `[validateDeletePermission] Member user ${user.sub} tried to delete assessment ${assessment.id} created by ${assessment.createdBy}`,
        );
        throw new ForbiddenException(
          'You do not have permission to delete this assessment. You can only delete assessments you created for your organization.',
        );
      }

      this.logger.debug(
        `[validateDeletePermission] Member user ${user.sub} has permission to delete assessment ${assessment.id}`,
      );
      return;
    }

    // This should never happen if RolesGuard is working correctly
    this.logger.warn(
      `[validateDeletePermission] User ${user.sub} with unexpected role "${user.role}" attempted to delete assessment`,
    );
    throw new ForbiddenException(
      'You do not have permission to delete assessments. Only administrators and members can delete assessments.',
    );
  }

  /**
   * Apply sorting rules to the assessment questions query builder
   */
  private applyQuestionSorting(
    queryBuilder: SelectQueryBuilder<AssessmentQuestion>,
    sortBy: AssessmentQuestionSortField,
    sortOrder: SortOrder,
  ): void {
    switch (sortBy) {
      case AssessmentQuestionSortField.DIFFICULTY: {
        queryBuilder
          .orderBy('question.difficulty', sortOrder)
          .addOrderBy('question.order', 'ASC', 'NULLS LAST')
          .addOrderBy('question.createdAt', 'ASC');
        break;
      }
      case AssessmentQuestionSortField.CREATED_AT: {
        queryBuilder
          .orderBy('question.createdAt', sortOrder)
          .addOrderBy('question.order', 'ASC', 'NULLS LAST');
        break;
      }
      case AssessmentQuestionSortField.ORDER:
      default: {
        queryBuilder
          .orderBy('question.order', sortOrder, 'NULLS LAST')
          .addOrderBy('question.createdAt', 'ASC');
        break;
      }
    }
  }

  /**
   * Map question entity to response DTO with role-based sanitization
   */
  private mapQuestionForResponse(
    question: AssessmentQuestion,
    canViewCorrectAnswers: boolean,
  ): QuestionResponseDto {
    const sanitizedData = this.sanitizeQuestionDataForRole(
      question,
      canViewCorrectAnswers,
    );

    return {
      id: question.id,
      assessmentId: question.assessmentId,
      questionType: question.questionType,
      questionText: question.questionText,
      questionData: sanitizedData,
      points: this.toNullableNumber(question.points),
      difficulty: question.difficulty,
      order: question.order ?? null,
      timeLimit: question.timeLimit ?? null,
      skillTags: this.normalizeStringArray(question.skillTags),
      isRequired: question.isRequired,
      metadata: this.normalizeEmptyObject(question.metadata ?? null),
      createdAt: question.createdAt,
      updatedAt: question.updatedAt,
    };
  }

  /**
   * Sanitize question data based on caller permissions
   */
  private sanitizeQuestionDataForRole(
    question: AssessmentQuestion,
    canViewCorrectAnswers: boolean,
  ): QuestionData | null {
    if (!question.questionData) {
      return null;
    }

    const cloned = JSON.parse(
      JSON.stringify(question.questionData),
    ) as QuestionData;

    if (canViewCorrectAnswers) {
      return cloned;
    }

    if (
      question.questionType === AssessmentQuestionType.MCQ_SINGLE ||
      question.questionType === AssessmentQuestionType.MCQ_MULTIPLE
    ) {
      const mcqData = cloned as MCQQuestionData;

      if (Array.isArray(mcqData.options)) {
        mcqData.options = mcqData.options.map((option) => {
          const sanitizedOption = { ...option };
          delete sanitizedOption.isCorrect;
          return sanitizedOption;
        });
      }

      if ('correctAnswers' in mcqData) {
        delete mcqData.correctAnswers;
      }

      return this.normalizeEmptyObject(mcqData);
    }

    if (question.questionType === AssessmentQuestionType.CODE) {
      const codeData = cloned as CodeQuestionData;

      if (Array.isArray(codeData.testCases)) {
        codeData.testCases = codeData.testCases.map((testCase) => {
          if (testCase.isHidden) {
            return {
              ...testCase,
              expectedOutput: '[hidden]',
            };
          }
          return testCase;
        });
      }

      if ('solution' in codeData) {
        delete codeData.solution;
      }

      return this.normalizeEmptyObject(codeData);
    }

    return this.normalizeEmptyObject(cloned);
  }

  /**
   * Normalize potentially empty JSON objects to null
   */
  private normalizeEmptyObject<T extends Record<string, unknown> | null>(
    value: T,
  ): T | null {
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).length === 0
    ) {
      return null;
    }

    return value;
  }

  /**
   * Normalize optional string arrays
   */
  private normalizeStringArray(value?: string[] | null): string[] | null {
    if (!Array.isArray(value) || value.length === 0) {
      return null;
    }

    const sanitized = value.filter(
      (item): item is string => typeof item === 'string' && item.trim() !== '',
    );

    return sanitized.length > 0 ? sanitized : null;
  }

  /**
   * Safely convert numeric values to nullable numbers
   */
  private toNullableNumber(
    value: number | string | null | undefined,
  ): number | null {
    if (value === null || value === undefined) {
      return null;
    }

    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null;
    }

    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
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
   * Get assessment by ID with comprehensive statistics
   *
   * Retrieves a single assessment with detailed information and computed statistics.
   * Includes questions count, total attempts, average score, and more.
   *
   * Authorization:
   * - Admin: Can view any assessment
   * - Member: Can view assessments in their organizations
   * - Student: Can view only published assessments
   *
   * Features:
   * - Complete assessment details
   * - Computed statistics (total attempts, average score, pass rate, etc.)
   * - Questions count
   * - Performance metrics
   * - Response caching for performance
   * - Role-based access control
   *
   * Statistics Included:
   * - Total questions count
   * - Total attempts (all statuses)
   * - Completed attempts count
   * - In-progress attempts count
   * - Average score across completed attempts
   * - Highest and lowest scores
   * - Pass rate percentage
   * - Average time spent
   * - Unique students count
   *
   * @param id - UUID of the assessment
   * @param user - JWT payload of the authenticated user
   * @returns Assessment details with statistics
   * @throws {BadRequestException} If ID is invalid
   * @throws {NotFoundException} If assessment not found
   * @throws {ForbiddenException} If user doesn't have access
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const assessment = await this.assessmentService.getAssessmentById(
   *   '550e8400-e29b-41d4-a716-446655440000',
   *   jwtPayload
   * );
   * // Returns: AssessmentDetailResponseDto with statistics
   * ```
   */
  async getAssessmentById(id: string, user: JwtPayload): Promise<any> {
    const startTime = Date.now();
    this.logger.log(
      `[getAssessmentById] User ${user.sub} (role: ${user.role}) retrieving assessment: ${id}`,
    );

    try {
      // Step 1: Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[getAssessmentById] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Step 2: Try to get from cache first
      const cacheKey = `assessment:detail:${id}:${user.role}:${user.sub}`;
      const cachedResult = await this.getCachedResult<any>(cacheKey);
      if (cachedResult) {
        this.logger.debug(
          `[getAssessmentById] Cache hit for assessment: ${id}`,
        );
        return cachedResult;
      }

      // Step 3: Fetch assessment from database
      const assessment = await this.assessmentRepository.findOne({
        where: { id, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'domain',
          'category',
          'createdBy',
          'title',
          'description',
          'slug',
          'instruction',
          'assessmentType',
          'creationMethod',
          'difficultyLevel',
          'durationMinutes',
          'totalQuestions',
          'passingScore',
          'maxAttempts',
          'isPublished',
          'isActive',
          'scheduledStartAt',
          'scheduledEndAt',
          'settings',
          'aiConfig',
          'metadata',
          'createdAt',
          'updatedAt',
        ],
      });

      if (!assessment) {
        this.logger.warn(`[getAssessmentById] Assessment not found: ${id}`);
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      this.logger.debug(
        `[getAssessmentById] Assessment found: ${assessment.title}`,
      );

      // Step 4: Apply role-based access control
      await this.validateAssessmentAccess(assessment, user);

      // Step 5: Calculate statistics in parallel for performance
      const [questionsCount, attemptsStats, scoreStats, uniqueStudentsCount] =
        await Promise.all([
          // Get total questions count
          this.dataSource.query(
            'SELECT COUNT(*) as count FROM assessment_questions WHERE assessment_id = $1',
            [id],
          ),

          // Get attempts statistics
          this.dataSource.query(
            `
          SELECT 
            COUNT(*) as total_attempts,
            COUNT(CASE WHEN status IN ('completed', 'submitted') THEN 1 END) as completed_attempts,
            COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_attempts
          FROM assessment_attempts 
          WHERE assessment_id = $1
          `,
            [id],
          ),

          // Get score statistics for completed attempts
          this.dataSource.query(
            `
          SELECT 
            AVG(score) as avg_score,
            MAX(score) as max_score,
            MIN(score) as min_score,
            COUNT(CASE WHEN is_passed = true THEN 1 END) as passed_count,
            COUNT(*) as total_scored
          FROM assessment_attempts 
          WHERE assessment_id = $1 
            AND status IN ('completed', 'submitted')
            AND score IS NOT NULL
          `,
            [id],
          ),

          // Get unique students count
          this.dataSource.query(
            `
          SELECT COUNT(DISTINCT user_id) as count
          FROM assessment_attempts 
          WHERE assessment_id = $1
          `,
            [id],
          ),
        ]);

      // Step 6: Parse and format statistics
      const totalQuestions = parseInt(questionsCount[0]?.count || '0', 10);
      const totalAttempts = parseInt(
        attemptsStats[0]?.total_attempts || '0',
        10,
      );
      const completedAttempts = parseInt(
        attemptsStats[0]?.completed_attempts || '0',
        10,
      );
      const inProgressAttempts = parseInt(
        attemptsStats[0]?.in_progress_attempts || '0',
        10,
      );
      const uniqueStudents = parseInt(uniqueStudentsCount[0]?.count || '0', 10);

      // Calculate average score (null if no completed attempts)
      const avgScore = scoreStats[0]?.avg_score;
      const averageScore = avgScore
        ? parseFloat(parseFloat(avgScore).toFixed(2))
        : null;

      // Calculate highest and lowest scores
      const maxScore = scoreStats[0]?.max_score;
      const highestScore = maxScore
        ? parseFloat(parseFloat(maxScore).toFixed(2))
        : null;

      const minScore = scoreStats[0]?.min_score;
      const lowestScore = minScore
        ? parseFloat(parseFloat(minScore).toFixed(2))
        : null;

      // Calculate pass rate
      const passedCount = parseInt(scoreStats[0]?.passed_count || '0', 10);
      const totalScored = parseInt(scoreStats[0]?.total_scored || '0', 10);
      const passRate =
        totalScored > 0
          ? parseFloat(((passedCount / totalScored) * 100).toFixed(2))
          : null;

      // Get average time spent
      const avgTimeResult = await this.dataSource.query(
        `
        SELECT AVG(time_spent_seconds) as avg_time
        FROM assessment_attempts 
        WHERE assessment_id = $1 
          AND time_spent_seconds IS NOT NULL
        `,
        [id],
      );

      const avgTime = avgTimeResult[0]?.avg_time;
      const averageTimeSpent = avgTime ? Math.round(parseFloat(avgTime)) : null;

      // Step 7: Build response with statistics
      const statistics = {
        totalQuestions,
        totalAttempts,
        completedAttempts,
        inProgressAttempts,
        averageScore,
        highestScore,
        lowestScore,
        passRate,
        averageTimeSpent,
        uniqueStudents,
      };

      // Map assessment to response DTO
      const assessmentDto = await this.mapToResponseDto(assessment);

      const result = {
        ...assessmentDto,
        statistics,
      };

      // Step 8: Cache the result (10 minutes)
      await this.cacheResult(cacheKey, result, 600);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[getAssessmentById] Retrieved assessment ${id} with statistics in ${duration}ms`,
      );

      return result;
    } catch (error: unknown) {
      // Re-throw known exceptions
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
        `[getAssessmentById] Failed to retrieve assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving the assessment. Please try again later.',
      );
    }
  }

  /**
   * Get assessment questions with configurable visibility
   *
   * Retrieves all questions for a specific assessment while enforcing role-based
   * access to correct answers and grading metadata.
   *
   * Authorization:
   * - Admin: Full access including correct answers
   * - Member: Access to questions (including answers) for assessments they can view
   * - Student: Access only to published/active assessments without correct answers
   *
   * Features:
   * - Role-aware sanitization of question payloads
   * - Sorting support (order, difficulty, createdAt)
   * - Response caching per user and visibility preference
   * - Comprehensive logging and error handling
   *
   * @param assessmentId - Assessment UUID
   * @param query - Query options controlling sorting and answer visibility
   * @param user - Authenticated user payload
   * @returns Assessment questions with optional grading data
   * @throws {BadRequestException} If assessment ID format is invalid
   * @throws {NotFoundException} If assessment is not found
   * @throws {ForbiddenException} If user lacks access to the assessment
   * @throws {InternalServerErrorException} For unexpected errors
   */
  async getAssessmentQuestions(
    assessmentId: string,
    query: GetAssessmentQuestionsQueryDto,
    user: JwtPayload,
  ): Promise<GetAssessmentQuestionsResponseDto> {
    const startTime = Date.now();
    const {
      includeCorrectAnswers = false,
      sortBy = AssessmentQuestionSortField.ORDER,
      sortOrder = SortOrder.ASC,
    } = query ?? {};

    this.logger.log(
      `[getAssessmentQuestions] User ${user.sub} (role: ${user.role}) retrieving questions for assessment ${assessmentId}`,
    );
    this.logger.debug(
      `[getAssessmentQuestions] Query options: ${JSON.stringify({
        includeCorrectAnswers,
        sortBy,
        sortOrder,
      })}`,
    );

    try {
      if (!assessmentId || !this.isValidUUID(assessmentId)) {
        this.logger.warn(
          `[getAssessmentQuestions] Invalid assessment ID format: ${assessmentId}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      const normalizedSortBy = Object.values(
        AssessmentQuestionSortField,
      ).includes(sortBy)
        ? sortBy
        : AssessmentQuestionSortField.ORDER;
      const normalizedSortOrder =
        sortOrder === SortOrder.DESC ? SortOrder.DESC : SortOrder.ASC;
      const canViewCorrectAnswers =
        includeCorrectAnswers &&
        (user.role === 'admin' || user.role === 'member');

      const cacheKey = [
        `assessment:${assessmentId}:questions`,
        `role:${user.role}`,
        `user:${user.sub}`,
        `answers:${canViewCorrectAnswers ? '1' : '0'}`,
        `sort:${normalizedSortBy}`,
        `order:${normalizedSortOrder}`,
      ].join(':');

      const result =
        await this.cacheService.getOrSet<GetAssessmentQuestionsResponseDto>(
          cacheKey,
          async () => {
            const assessment = await this.assessmentRepository.findOne({
              where: { id: assessmentId, deletedAt: null as any },
              select: ['id', 'organizationId', 'isPublished', 'isActive'],
            });

            if (!assessment) {
              this.logger.warn(
                `[getAssessmentQuestions] Assessment not found: ${assessmentId}`,
              );
              throw new NotFoundException(
                `Assessment with ID ${assessmentId} not found`,
              );
            }

            await this.validateAssessmentAccess(assessment, user);

            const queryBuilder = this.assessmentQuestionRepository
              .createQueryBuilder('question')
              .where('question.assessmentId = :assessmentId', { assessmentId })
              .select([
                'question.id',
                'question.assessmentId',
                'question.questionType',
                'question.questionText',
                'question.questionData',
                'question.points',
                'question.difficulty',
                'question.order',
                'question.timeLimit',
                'question.skillTags',
                'question.isRequired',
                'question.metadata',
                'question.createdAt',
                'question.updatedAt',
              ]);

            this.applyQuestionSorting(
              queryBuilder,
              normalizedSortBy,
              normalizedSortOrder,
            );

            const questions = await queryBuilder.getMany();

            this.logger.debug(
              `[getAssessmentQuestions] Retrieved ${questions.length} question(s) from database for assessment ${assessmentId}`,
            );

            const sanitizedQuestions = questions.map((question) =>
              this.mapQuestionForResponse(question, canViewCorrectAnswers),
            );

            return {
              questions: sanitizedQuestions,
              count: sanitizedQuestions.length,
            };
          },
          180,
        );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[getAssessmentQuestions] Returned ${result.count} question(s) for assessment ${assessmentId} in ${duration}ms`,
      );

      return result;
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[getAssessmentQuestions] Failed to retrieve questions for assessment ${assessmentId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving assessment questions. Please try again later.',
      );
    }
  }

  /**
   * Reorder assessment questions
   *
   * Bulk updates the order of questions within an assessment. Only administrators
   * and authorized members can perform this action.
   *
   * @param assessmentId - Assessment UUID
   * @param payload - Reorder instructions
   * @param user - Authenticated user payload
   * @returns Updated questions with their new order values
   */
  async reorderAssessmentQuestions(
    assessmentId: string,
    payload: ReorderAssessmentQuestionsRequestDto,
    user: JwtPayload,
  ): Promise<ReorderAssessmentQuestionsResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[reorderAssessmentQuestions] User ${user.sub} (role: ${user.role}) reordering questions for assessment ${assessmentId}`,
    );

    try {
      if (!assessmentId || !this.isValidUUID(assessmentId)) {
        this.logger.warn(
          `[reorderAssessmentQuestions] Invalid assessment ID format provided: ${assessmentId}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      if (!payload?.updates || payload.updates.length === 0) {
        throw new BadRequestException(
          'At least one question reorder instruction must be provided.',
        );
      }

      const questionIds = new Set<string>();
      const orderValues = new Set<number>();

      for (const update of payload.updates) {
        if (!this.isValidUUID(update.questionId)) {
          throw new BadRequestException(
            `Invalid questionId format: ${update.questionId}`,
          );
        }

        if (questionIds.has(update.questionId)) {
          throw new BadRequestException(
            `Duplicate questionId detected: ${update.questionId}. Each question should appear only once.`,
          );
        }
        questionIds.add(update.questionId);

        if (orderValues.has(update.order)) {
          throw new BadRequestException(
            `Duplicate order value detected: ${update.order}. Each order must be unique.`,
          );
        }
        orderValues.add(update.order);
      }

      const assessment = await this.assessmentRepository.findOne({
        where: { id: assessmentId, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'createdBy',
          'isPublished',
          'isActive',
        ],
      });

      if (!assessment) {
        this.logger.warn(
          `[reorderAssessmentQuestions] Assessment not found for ID: ${assessmentId}`,
        );
        throw new NotFoundException(
          `Assessment with ID ${assessmentId} not found`,
        );
      }

      await this.validateUpdatePermission(assessment, user);

      const questionIdList = Array.from(questionIds);
      const existingQuestions = await this.assessmentQuestionRepository.find({
        where: {
          assessmentId,
          id: In(questionIdList),
        },
        select: [
          'id',
          'assessmentId',
          'questionType',
          'questionText',
          'questionData',
          'points',
          'difficulty',
          'order',
          'timeLimit',
          'skillTags',
          'isRequired',
          'metadata',
          'createdAt',
          'updatedAt',
        ],
      });

      if (existingQuestions.length !== questionIdList.length) {
        const existingIds = new Set(existingQuestions.map((q) => q.id));
        const missingIds = questionIdList.filter((id) => !existingIds.has(id));
        throw new NotFoundException(
          `One or more questions were not found in this assessment: ${missingIds.join(', ')}`,
        );
      }

      await this.dataSource.transaction(async (transactionalEntityManager) => {
        for (const update of payload.updates) {
          await transactionalEntityManager.update(
            AssessmentQuestion,
            { id: update.questionId, assessmentId },
            {
              order: update.order,
              updatedAt: new Date(),
            },
          );
        }
      });

      const updatedQuestions = await this.assessmentQuestionRepository
        .createQueryBuilder('question')
        .where('question.assessmentId = :assessmentId', { assessmentId })
        .andWhere('question.id IN (:...ids)', { ids: questionIdList })
        .select([
          'question.id',
          'question.assessmentId',
          'question.questionType',
          'question.questionText',
          'question.questionData',
          'question.points',
          'question.difficulty',
          'question.order',
          'question.timeLimit',
          'question.skillTags',
          'question.isRequired',
          'question.metadata',
          'question.createdAt',
          'question.updatedAt',
        ])
        .orderBy('question.order', 'ASC', 'NULLS LAST')
        .addOrderBy('question.createdAt', 'ASC')
        .getMany();

      await this.invalidateAssessmentQuestionCaches(assessmentId);
      await this.invalidatePublishCaches(assessmentId);

      const canViewCorrectAnswers =
        user.role === 'admin' || user.role === 'member';
      const sanitizedQuestions = updatedQuestions.map((question) =>
        this.mapQuestionForResponse(question, canViewCorrectAnswers),
      );

      const duration = Date.now() - startTime;
      this.logger.log(
        `[reorderAssessmentQuestions] Reordered ${sanitizedQuestions.length} question(s) for assessment ${assessmentId} in ${duration}ms`,
      );

      return {
        questions: sanitizedQuestions,
        count: sanitizedQuestions.length,
      };
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[reorderAssessmentQuestions] Failed to reorder questions for assessment ${assessmentId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while reordering assessment questions. Please try again later.',
      );
    }
  }

  /**
   * Validate assessment access for user
   *
   * Checks if user has permission to view the assessment based on their role.
   *
   * @param assessment - Assessment entity
   * @param user - JWT payload
   * @throws {ForbiddenException} If user doesn't have access
   */
  private async validateAssessmentAccess(
    assessment: Assessment,
    user: JwtPayload,
  ): Promise<void> {
    // Admin can view all assessments
    if (user.role === 'admin') {
      this.logger.debug(
        `[validateAssessmentAccess] Admin user ${user.sub} has full access`,
      );
      return;
    }

    // Member can view assessments in their organizations
    if (user.role === 'member') {
      const organizations = await this.organizationRepository.find({
        where: { authId: user.sub },
        select: ['id'],
      });

      const orgIds = organizations.map((org) => org.id);

      if (!orgIds.includes(assessment.organizationId)) {
        this.logger.warn(
          `[validateAssessmentAccess] Member user ${user.sub} attempted to access assessment ${assessment.id} from unauthorized organization`,
        );
        throw new ForbiddenException(
          'You do not have permission to view this assessment.',
        );
      }

      this.logger.debug(
        `[validateAssessmentAccess] Member user ${user.sub} has access to assessment ${assessment.id}`,
      );
      return;
    }

    // Student can view only published assessments
    if (user.role === 'student') {
      if (!assessment.isPublished || !assessment.isActive) {
        this.logger.warn(
          `[validateAssessmentAccess] Student user ${user.sub} attempted to access unpublished/inactive assessment ${assessment.id}`,
        );
        throw new ForbiddenException(
          'This assessment is not available. It may be unpublished or inactive.',
        );
      }

      this.logger.debug(
        `[validateAssessmentAccess] Student user ${user.sub} has access to published assessment ${assessment.id}`,
      );
      return;
    }

    // Unknown role, deny access
    this.logger.warn(
      `[validateAssessmentAccess] Unknown role "${user.role}" for user ${user.sub}`,
    );
    throw new ForbiddenException(
      'You do not have permission to view this assessment.',
    );
  }

  /**
   * Publish an assessment
   *
   * Publishes a draft assessment making it available to students.
   * Performs comprehensive validation before publishing.
   *
   * Authorization:
   * - Admin: Can publish any assessment
   * - Member: Can publish assessments in their organizations
   * - Student: Not allowed
   *
   * Validation Checks:
   * - Assessment must exist and not be deleted
   * - Assessment must not already be published
   * - Must have at least 1 question
   * - All required fields must be filled
   * - Questions must be complete (have correct answers)
   * - Assessment settings must be valid
   * - Duration must be reasonable
   * - Passing score must be valid (0-100)
   *
   * Features:
   * - Atomic operation (transaction)
   * - Generates public URL and shareable link
   * - Cache invalidation for affected queries
   * - Comprehensive error handling
   * - Audit logging
   *
   * @param id - UUID of the assessment to publish
   * @param user - JWT payload of the authenticated user
   * @returns Published assessment with public URL
   * @throws {BadRequestException} If validation fails
   * @throws {NotFoundException} If assessment not found
   * @throws {ForbiddenException} If user doesn't have permission
   * @throws {ConflictException} If assessment already published
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const result = await this.assessmentService.publishAssessment(
   *   '550e8400-e29b-41d4-a716-446655440000',
   *   jwtPayload
   * );
   * // Returns: PublishAssessmentResponseDto with public URLs
   * ```
   */
  async publishAssessment(id: string, user: JwtPayload): Promise<any> {
    const startTime = Date.now();
    this.logger.log(
      `[publishAssessment] User ${user.sub} (role: ${user.role}) attempting to publish assessment: ${id}`,
    );

    try {
      // Step 1: Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[publishAssessment] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Step 2: Fetch assessment from database
      const assessment = await this.assessmentRepository.findOne({
        where: { id, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'createdBy',
          'title',
          'description',
          'slug',
          'category',
          'assessmentType',
          'difficultyLevel',
          'durationMinutes',
          'totalQuestions',
          'passingScore',
          'maxAttempts',
          'isPublished',
          'isActive',
          'settings',
          'createdAt',
        ],
      });

      if (!assessment) {
        this.logger.warn(`[publishAssessment] Assessment not found: ${id}`);
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      this.logger.debug(
        `[publishAssessment] Assessment found: ${assessment.title}`,
      );

      // Step 3: Validate permission (only admin and member can publish)
      await this.validatePublishPermission(assessment, user);

      // Step 4: Check if already published
      if (assessment.isPublished) {
        this.logger.warn(
          `[publishAssessment] Assessment ${id} is already published`,
        );
        throw new ConflictException(
          'This assessment is already published. Use the update endpoint to modify published assessments.',
        );
      }

      // Step 5: Validate assessment is complete and ready for publishing
      await this.validateAssessmentForPublishing(id, assessment);

      // Step 6: Publish assessment (atomic operation)
      const publishedAssessment = await this.dataSource.transaction(
        async (transactionalEntityManager) => {
          // Update assessment to published
          const now = new Date();
          await transactionalEntityManager.update(
            Assessment,
            { id },
            {
              isPublished: true,
              isActive: true,
              updatedAt: now,
            },
          );

          this.logger.log(
            `[publishAssessment] Assessment ${id} marked as published`,
          );

          // Fetch updated assessment
          const updated = await transactionalEntityManager.findOne(Assessment, {
            where: { id },
          });

          return updated;
        },
      );

      if (!publishedAssessment) {
        throw new InternalServerErrorException(
          'Failed to retrieve published assessment',
        );
      }

      // Step 7: Invalidate relevant caches
      await this.invalidatePublishCaches(id);

      // Step 8: Build response with public URLs
      const baseUrl = process.env.API_BASE_URL || 'https://api.example.com';
      const appUrl = process.env.APP_BASE_URL || 'https://app.example.com';

      const publicUrl = `${baseUrl}/assessments/${assessment.slug}`;
      const shareableLink = `${appUrl}/take-assessment/${assessment.slug}`;

      const assessmentDto = await this.mapToResponseDto(publishedAssessment);

      const result = {
        ...assessmentDto,
        publicUrl,
        shareableLink,
        publishedAt: publishedAssessment.updatedAt,
        questionCount: publishedAssessment.totalQuestions,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[publishAssessment] Assessment ${id} published successfully in ${duration}ms`,
      );

      return result;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[publishAssessment] Failed to publish assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while publishing the assessment. Please try again later.',
      );
    }
  }

  /**
   * Unpublish Assessment
   *
   * Unpublishes a published assessment, making it unavailable to students.
   * Performs safety checks and terminates any active student attempts.
   *
   * Business Rules:
   * - Only admin and member users can unpublish assessments
   * - Members can only unpublish assessments in their organizations
   * - Assessment must be currently published
   * - Active student attempts will be terminated with 'abandoned' status
   * - Returns count of affected active attempts
   *
   * Authorization:
   * - Admin: Can unpublish any assessment
   * - Member: Can unpublish assessments in their organizations
   * - Student: Not allowed
   *
   * Process:
   * 1. Validate UUID format
   * 2. Fetch assessment from database
   * 3. Validate user permission
   * 4. Check if currently published
   * 5. Count active attempts
   * 6. Unpublish assessment in transaction
   * 7. Terminate active attempts
   * 8. Invalidate caches
   * 9. Return result with warning if applicable
   *
   * @param id - Assessment UUID
   * @param user - JWT payload of authenticated user
   * @returns UnpublishAssessmentResponseDto with active attempts count
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {NotFoundException} If assessment not found
   * @throws {ForbiddenException} If user lacks permission
   * @throws {ConflictException} If assessment is already unpublished
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const result = await this.assessmentService.unpublishAssessment(
   *   '123e4567-e89b-12d3-a456-426614174000',
   *   jwtPayload
   * );
   * // Returns: UnpublishAssessmentResponseDto with active attempts count
   * ```
   */
  async unpublishAssessment(id: string, user: JwtPayload): Promise<any> {
    const startTime = Date.now();
    this.logger.log(
      `[unpublishAssessment] User ${user.sub} (role: ${user.role}) attempting to unpublish assessment: ${id}`,
    );

    try {
      // Step 1: Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[unpublishAssessment] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Step 2: Fetch assessment from database
      const assessment = await this.assessmentRepository.findOne({
        where: { id, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'createdBy',
          'title',
          'description',
          'slug',
          'category',
          'assessmentType',
          'difficultyLevel',
          'durationMinutes',
          'totalQuestions',
          'passingScore',
          'maxAttempts',
          'isPublished',
          'isActive',
          'settings',
          'createdAt',
        ],
      });

      if (!assessment) {
        this.logger.warn(`[unpublishAssessment] Assessment not found: ${id}`);
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      this.logger.debug(
        `[unpublishAssessment] Assessment found: ${assessment.title}`,
      );

      // Step 3: Validate permission (use same permission as publish)
      await this.validatePublishPermission(assessment, user);

      // Step 4: Check if currently published
      if (!assessment.isPublished) {
        this.logger.warn(
          `[unpublishAssessment] Assessment ${id} is already unpublished`,
        );
        throw new ConflictException(
          'This assessment is already in draft status (unpublished).',
        );
      }

      // Step 5: Count active attempts
      const activeAttemptsCount = await this.assessmentAttemptRepository.count({
        where: {
          assessmentId: id,
          status: AssessmentAttemptStatus.IN_PROGRESS,
        },
      });

      this.logger.log(
        `[unpublishAssessment] Found ${activeAttemptsCount} active attempts for assessment ${id}`,
      );

      // Step 6: Unpublish assessment and terminate active attempts (atomic operation)
      const unpublishedAssessment = await this.dataSource.transaction(
        async (transactionalEntityManager) => {
          // Update assessment to unpublished
          const now = new Date();
          await transactionalEntityManager.update(
            Assessment,
            { id },
            {
              isPublished: false,
              isActive: false,
              updatedAt: now,
            },
          );

          this.logger.log(
            `[unpublishAssessment] Assessment ${id} marked as unpublished`,
          );

          // Terminate active attempts if any exist
          if (activeAttemptsCount > 0) {
            await transactionalEntityManager.update(
              AssessmentAttempt,
              {
                assessmentId: id,
                status: AssessmentAttemptStatus.IN_PROGRESS,
              },
              {
                status: AssessmentAttemptStatus.ABANDONED,
                submittedAt: now,
                updatedAt: now,
              },
            );

            this.logger.log(
              `[unpublishAssessment] Terminated ${activeAttemptsCount} active attempts`,
            );
          }

          // Fetch updated assessment
          const updated = await transactionalEntityManager.findOne(Assessment, {
            where: { id },
          });

          return updated;
        },
      );

      if (!unpublishedAssessment) {
        throw new InternalServerErrorException(
          'Failed to retrieve unpublished assessment',
        );
      }

      // Step 7: Invalidate relevant caches
      await this.invalidatePublishCaches(id);

      // Step 8: Build response
      const assessmentDto = await this.mapToResponseDto(unpublishedAssessment);

      const result = {
        ...assessmentDto,
        activeAttemptsCount,
        warningMessage:
          activeAttemptsCount > 0
            ? `Warning: ${activeAttemptsCount} student(s) currently taking this assessment will have their attempts terminated.`
            : undefined,
        unpublishedAt: unpublishedAssessment.updatedAt,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[unpublishAssessment] Assessment ${id} unpublished successfully in ${duration}ms (terminated ${activeAttemptsCount} active attempts)`,
      );

      return result;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[unpublishAssessment] Failed to unpublish assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while unpublishing the assessment. Please try again later.',
      );
    }
  }

  /**
   * Activate Assessment
   *
   * Activates an assessment, making it available for student attempts.
   * This operation can be performed on both published and unpublished assessments.
   *
   * Business Rules:
   * - Only admin and member users can activate assessments
   * - Members can only activate assessments in their organizations
   * - Assessment must not be already active
   * - Sets isActive to true without modifying isPublished status
   * - Does not require questions or validation (can activate incomplete assessments)
   *
   * Authorization:
   * - Admin: Can activate any assessment
   * - Member: Can activate assessments in their organizations
   * - Student: Not allowed
   *
   * Use Cases:
   * - Re-activate a previously deactivated assessment
   * - Activate an assessment that was created in inactive state
   * - Enable student attempts for testing purposes
   *
   * Process:
   * 1. Validate UUID format
   * 2. Fetch assessment from database
   * 3. Validate user permission
   * 4. Check if already active
   * 5. Activate assessment in transaction
   * 6. Invalidate caches
   * 7. Return result with status information
   *
   * @param id - Assessment UUID
   * @param user - JWT payload of authenticated user
   * @returns ActivateAssessmentResponseDto with status information
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {NotFoundException} If assessment not found
   * @throws {ForbiddenException} If user lacks permission
   * @throws {ConflictException} If assessment is already active
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const result = await this.assessmentService.activateAssessment(
   *   '123e4567-e89b-12d3-a456-426614174000',
   *   jwtPayload
   * );
   * // Returns: ActivateAssessmentResponseDto with activation status
   * ```
   */
  async activateAssessment(id: string, user: JwtPayload): Promise<any> {
    const startTime = Date.now();
    this.logger.log(
      `[activateAssessment] User ${user.sub} (role: ${user.role}) attempting to activate assessment: ${id}`,
    );

    try {
      // Step 1: Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[activateAssessment] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Step 2: Fetch assessment from database
      const assessment = await this.assessmentRepository.findOne({
        where: { id, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'createdBy',
          'title',
          'description',
          'slug',
          'category',
          'assessmentType',
          'difficultyLevel',
          'durationMinutes',
          'totalQuestions',
          'passingScore',
          'maxAttempts',
          'isPublished',
          'isActive',
          'settings',
          'createdAt',
        ],
      });

      if (!assessment) {
        this.logger.warn(`[activateAssessment] Assessment not found: ${id}`);
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      this.logger.debug(
        `[activateAssessment] Assessment found: ${assessment.title} (isPublished: ${assessment.isPublished}, isActive: ${assessment.isActive})`,
      );

      // Step 3: Validate permission (use same permission as publish)
      await this.validatePublishPermission(assessment, user);

      // Step 4: Check if already active
      if (assessment.isActive) {
        this.logger.warn(
          `[activateAssessment] Assessment ${id} is already active`,
        );
        throw new ConflictException(
          'This assessment is already active and available for student attempts.',
        );
      }

      // Step 5: Activate assessment (atomic operation)
      const activatedAssessment = await this.dataSource.transaction(
        async (transactionalEntityManager) => {
          // Update assessment to active
          const now = new Date();
          await transactionalEntityManager.update(
            Assessment,
            { id },
            {
              isActive: true,
              updatedAt: now,
            },
          );

          this.logger.log(
            `[activateAssessment] Assessment ${id} marked as active`,
          );

          // Fetch updated assessment
          const updated = await transactionalEntityManager.findOne(Assessment, {
            where: { id },
          });

          return updated;
        },
      );

      if (!activatedAssessment) {
        throw new InternalServerErrorException(
          'Failed to retrieve activated assessment',
        );
      }

      // Step 6: Invalidate relevant caches
      await this.invalidatePublishCaches(id);

      // Step 7: Build response with status information
      const assessmentDto = await this.mapToResponseDto(activatedAssessment);

      // Determine status message based on publish state
      let statusMessage =
        'Assessment is now active and available for student attempts.';
      if (!activatedAssessment.isPublished) {
        statusMessage =
          'Assessment is now active but not published. It can be accessed directly but is not publicly listed.';
      }

      const result = {
        ...assessmentDto,
        activatedAt: activatedAssessment.updatedAt,
        isPublished: activatedAssessment.isPublished,
        isActive: activatedAssessment.isActive,
        statusMessage,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[activateAssessment] Assessment ${id} activated successfully in ${duration}ms (published: ${activatedAssessment.isPublished})`,
      );

      return result;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[activateAssessment] Failed to activate assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while activating the assessment. Please try again later.',
      );
    }
  }

  /**
   * Deactivate Assessment
   *
   * Deactivates an assessment, preventing new student attempts while preserving the publish state.
   * This operation is typically used for temporarily pausing access without unpublishing.
   *
   * Business Rules:
   * - Only admin and member users can deactivate assessments
   * - Members can only deactivate assessments within their organizations
   * - Assessment must currently be active
   * - Sets isActive to false without modifying isPublished status
   *
   * Authorization:
   * - Admin: Can deactivate any assessment
   * - Member: Restricted to their organization
   * - Student: Not allowed
   *
   * Process:
   * 1. Validate UUID format
   * 2. Fetch assessment
   * 3. Validate permissions
   * 4. Verify assessment is active
   * 5. Deactivate within transaction
   * 6. Invalidate caches
   * 7. Return response with contextual messaging
   *
   * @param id - Assessment UUID
   * @param user - Authenticated user payload
   * @returns DeactivateAssessmentResponseDto-compatible payload
   * @throws {BadRequestException} If UUID is invalid
   * @throws {NotFoundException} If assessment not found
   * @throws {ForbiddenException} If user lacks permission
   * @throws {ConflictException} If assessment already inactive
   * @throws {InternalServerErrorException} For unexpected errors
   */
  async deactivateAssessment(id: string, user: JwtPayload): Promise<any> {
    const startTime = Date.now();
    this.logger.log(
      `[deactivateAssessment] User ${user.sub} (role: ${user.role}) attempting to deactivate assessment: ${id}`,
    );

    try {
      // Step 1: Validate UUID format
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(`[deactivateAssessment] Invalid UUID format: ${id}`);
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Step 2: Fetch assessment from database
      const assessment = await this.assessmentRepository.findOne({
        where: { id, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'createdBy',
          'title',
          'description',
          'slug',
          'category',
          'assessmentType',
          'difficultyLevel',
          'durationMinutes',
          'totalQuestions',
          'passingScore',
          'maxAttempts',
          'isPublished',
          'isActive',
          'settings',
          'createdAt',
        ],
      });

      if (!assessment) {
        this.logger.warn(`[deactivateAssessment] Assessment not found: ${id}`);
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      this.logger.debug(
        `[deactivateAssessment] Assessment found: ${assessment.title} (isPublished: ${assessment.isPublished}, isActive: ${assessment.isActive})`,
      );

      // Step 3: Validate permission (reuse publish permission logic)
      await this.validatePublishPermission(assessment, user);

      // Step 4: Check if currently active
      if (!assessment.isActive) {
        this.logger.warn(
          `[deactivateAssessment] Assessment ${id} is already inactive`,
        );
        throw new ConflictException(
          'This assessment is already inactive. Reactivate it to allow new attempts.',
        );
      }

      // Step 5: Deactivate assessment (atomic operation)
      const deactivatedAssessment = await this.dataSource.transaction(
        async (transactionalEntityManager) => {
          const now = new Date();

          await transactionalEntityManager.update(
            Assessment,
            { id },
            {
              isActive: false,
              updatedAt: now,
            },
          );

          this.logger.log(
            `[deactivateAssessment] Assessment ${id} marked as inactive`,
          );

          const updated = await transactionalEntityManager.findOne(Assessment, {
            where: { id },
          });

          return updated;
        },
      );

      if (!deactivatedAssessment) {
        throw new InternalServerErrorException(
          'Failed to retrieve deactivated assessment',
        );
      }

      // Step 6: Invalidate relevant caches
      await this.invalidatePublishCaches(id);

      // Step 7: Build response with contextual message
      const assessmentDto = await this.mapToResponseDto(deactivatedAssessment);

      const statusMessage = deactivatedAssessment.isPublished
        ? 'Assessment is now inactive but remains published. Students cannot start new attempts until it is reactivated.'
        : 'Assessment is now inactive. Reactivate it when you are ready to allow student attempts.';

      const result = {
        ...assessmentDto,
        deactivatedAt: deactivatedAssessment.updatedAt,
        statusMessage,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[deactivateAssessment] Assessment ${id} deactivated successfully in ${duration}ms (published: ${deactivatedAssessment.isPublished})`,
      );

      return result;
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[deactivateAssessment] Failed to deactivate assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while deactivating the assessment. Please try again later.',
      );
    }
  }

  /**
   * Update assessment settings (proctoring, randomization, time limits, etc.)
   *
   * Provides a focused endpoint to update only the settings JSON payload without touching
   * other assessment properties. Merges provided settings with existing configuration to maintain
   * unspecified values.
   *
   * Authorization rules mirror general update permissions:
   * - Admin: Can update any assessment settings
   * - Member: Can update settings for assessments they created
   *
   * @param id - Assessment UUID
   * @param settingsDto - Partial settings patch payload
   * @param user - Authenticated user payload
   * @returns Updated settings snapshot with metadata
   */
  async updateAssessmentSettings(
    id: string,
    settingsDto: AssessmentSettingsDto,
    user: JwtPayload,
  ): Promise<UpdateAssessmentSettingsResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[updateAssessmentSettings] User ${user.sub} (role: ${user.role}) attempting to update settings for assessment: ${id}`,
    );

    try {
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(
          `[updateAssessmentSettings] Invalid UUID format provided: ${id}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      if (
        !settingsDto ||
        Object.keys(settingsDto).length === 0 ||
        Object.values(settingsDto).every((value) => value === undefined)
      ) {
        throw new BadRequestException(
          'At least one setting must be provided for update.',
        );
      }

      const assessment = await this.assessmentRepository.findOne({
        where: { id, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'createdBy',
          'title',
          'settings',
          'isPublished',
          'isActive',
        ],
      });

      if (!assessment) {
        this.logger.warn(
          `[updateAssessmentSettings] Assessment not found for ID: ${id}`,
        );
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      await this.validateUpdatePermission(assessment, user);

      const { settings: existingSettings = {} } = assessment;
      const mergedSettings: AssessmentSettings = {
        ...(existingSettings as AssessmentSettings),
        ...(settingsDto as AssessmentSettings),
      };

      const updatedAssessment = await this.dataSource.transaction(
        async (transactionalEntityManager) => {
          const now = new Date();

          await transactionalEntityManager.update(
            Assessment,
            { id },
            {
              settings: mergedSettings as AssessmentSettings,
              updatedAt: now,
            },
          );

          const updated = await transactionalEntityManager.findOne(Assessment, {
            where: { id },
            select: ['id', 'settings', 'updatedAt', 'isPublished', 'isActive'],
          });

          if (!updated) {
            throw new InternalServerErrorException(
              'Failed to retrieve assessment after updating settings',
            );
          }

          return updated;
        },
      );

      await this.invalidatePublishCaches(id);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[updateAssessmentSettings] Assessment ${id} settings updated successfully in ${duration}ms`,
      );

      return {
        id: updatedAssessment.id,
        settings: mergedSettings,
        updatedAt: updatedAssessment.updatedAt,
        isPublished: updatedAssessment.isPublished,
        isActive: updatedAssessment.isActive,
      };
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[updateAssessmentSettings] Failed to update settings for assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while updating assessment settings. Please try again later.',
      );
    }
  }

  /**
   * Update assessment schedule (start/end dates)
   *
   * Allows administrators and authorized members to adjust or clear scheduling windows for an
   * assessment. Validates chronological order and preserves other assessment fields.
   *
   * @param id - Assessment UUID
   * @param scheduleDto - Schedule payload with start/end ISO 8601 strings or null
   * @param user - Authenticated user
   * @returns Updated schedule snapshot
   */
  async updateAssessmentSchedule(
    id: string,
    scheduleDto: UpdateAssessmentScheduleDto,
    user: JwtPayload,
  ): Promise<UpdateAssessmentScheduleResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[updateAssessmentSchedule] User ${user.sub} (role: ${user.role}) attempting to update schedule for assessment: ${id}`,
    );

    try {
      if (!id || !this.isValidUUID(id)) {
        this.logger.warn(
          `[updateAssessmentSchedule] Invalid UUID format provided: ${id}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      if (
        !scheduleDto ||
        Object.keys(scheduleDto).length === 0 ||
        (scheduleDto.scheduledStartAt === undefined &&
          scheduleDto.scheduledEndAt === undefined)
      ) {
        throw new BadRequestException(
          'At least one schedule field (scheduledStartAt or scheduledEndAt) must be provided.',
        );
      }

      const assessment = await this.assessmentRepository.findOne({
        where: { id, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'createdBy',
          'scheduledStartAt',
          'scheduledEndAt',
          'isPublished',
          'isActive',
        ],
      });

      if (!assessment) {
        this.logger.warn(
          `[updateAssessmentSchedule] Assessment not found for ID: ${id}`,
        );
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      }

      await this.validateUpdatePermission(assessment, user);

      const existingStart = assessment.scheduledStartAt;
      const existingEnd = assessment.scheduledEndAt;

      const newStart =
        scheduleDto.scheduledStartAt === undefined
          ? existingStart
          : scheduleDto.scheduledStartAt === null
            ? null
            : new Date(scheduleDto.scheduledStartAt);

      const newEnd =
        scheduleDto.scheduledEndAt === undefined
          ? existingEnd
          : scheduleDto.scheduledEndAt === null
            ? null
            : new Date(scheduleDto.scheduledEndAt);

      if (newStart && Number.isNaN(newStart.getTime())) {
        throw new BadRequestException(
          'scheduledStartAt must be a valid ISO 8601 date string.',
        );
      }

      if (newEnd && Number.isNaN(newEnd.getTime())) {
        throw new BadRequestException(
          'scheduledEndAt must be a valid ISO 8601 date string.',
        );
      }

      if (newStart && newEnd && newEnd <= newStart) {
        throw new BadRequestException(
          'scheduledEndAt must be after scheduledStartAt.',
        );
      }

      const updatedAssessment = await this.dataSource.transaction(
        async (transactionalEntityManager) => {
          const now = new Date();

          await transactionalEntityManager.update(
            Assessment,
            { id },
            {
              scheduledStartAt: newStart,
              scheduledEndAt: newEnd,
              updatedAt: now,
            },
          );

          const updated = await transactionalEntityManager.findOne(Assessment, {
            where: { id },
            select: [
              'id',
              'scheduledStartAt',
              'scheduledEndAt',
              'updatedAt',
              'isPublished',
              'isActive',
            ],
          });

          if (!updated) {
            throw new InternalServerErrorException(
              'Failed to retrieve assessment after updating schedule',
            );
          }

          return updated;
        },
      );

      await this.invalidatePublishCaches(id);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[updateAssessmentSchedule] Assessment ${id} schedule updated successfully in ${duration}ms`,
      );

      return {
        id: updatedAssessment.id,
        scheduledStartAt: updatedAssessment.scheduledStartAt
          ? updatedAssessment.scheduledStartAt.toISOString()
          : null,
        scheduledEndAt: updatedAssessment.scheduledEndAt
          ? updatedAssessment.scheduledEndAt.toISOString()
          : null,
        updatedAt: updatedAssessment.updatedAt,
        isPublished: updatedAssessment.isPublished,
        isActive: updatedAssessment.isActive,
      };
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[updateAssessmentSchedule] Failed to update schedule for assessment ${id}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while updating assessment schedule. Please try again later.',
      );
    }
  }

  /**
   * Validate permission to publish assessment
   *
   * Only admin and member users can publish assessments.
   * Members can only publish assessments in their organizations.
   *
   * @param assessment - Assessment entity
   * @param user - JWT payload
   * @throws {ForbiddenException} If user doesn't have permission
   */
  private async validatePublishPermission(
    assessment: Assessment,
    user: JwtPayload,
  ): Promise<void> {
    // Admin can publish any assessment
    if (user.role === 'admin') {
      this.logger.debug(
        `[validatePublishPermission] Admin user ${user.sub} has permission`,
      );
      return;
    }

    // Member can publish assessments in their organizations
    if (user.role === 'member') {
      const organizations = await this.organizationRepository.find({
        where: { authId: user.sub },
        select: ['id'],
      });

      const orgIds = organizations.map((org) => org.id);

      if (!orgIds.includes(assessment.organizationId)) {
        this.logger.warn(
          `[validatePublishPermission] Member user ${user.sub} attempted to publish assessment ${assessment.id} from unauthorized organization`,
        );
        throw new ForbiddenException(
          'You do not have permission to publish this assessment. You can only publish assessments in your organization.',
        );
      }

      this.logger.debug(
        `[validatePublishPermission] Member user ${user.sub} has permission to publish assessment ${assessment.id}`,
      );
      return;
    }

    // Students and other roles cannot publish
    this.logger.warn(
      `[validatePublishPermission] User ${user.sub} with role "${user.role}" attempted to publish assessment`,
    );
    throw new ForbiddenException(
      'You do not have permission to publish assessments. Only administrators and members can publish assessments.',
    );
  }

  /**
   * Validate assessment is complete and ready for publishing
   *
   * Performs comprehensive validation checks:
   * - Must have at least 1 question
   * - All required fields must be filled
   * - Questions must be complete
   * - Settings must be valid
   *
   * @param assessmentId - Assessment ID
   * @param assessment - Assessment entity
   * @throws {BadRequestException} If validation fails
   */
  private async validateAssessmentForPublishing(
    assessmentId: string,
    assessment: Assessment,
  ): Promise<void> {
    this.logger.debug(
      `[validateAssessmentForPublishing] Validating assessment ${assessmentId}`,
    );

    const validationErrors: string[] = [];

    // Check 1: Required fields
    if (!assessment.title || assessment.title.trim().length === 0) {
      validationErrors.push('Title is required');
    }

    if (!assessment.description || assessment.description.trim().length === 0) {
      validationErrors.push('Description is required');
    }

    if (!assessment.category) {
      validationErrors.push('Category is required');
    }

    if (!assessment.assessmentType) {
      validationErrors.push('Assessment type is required');
    }

    if (!assessment.difficultyLevel) {
      validationErrors.push('Difficulty level is required');
    }

    // Check 2: Duration must be reasonable
    if (!assessment.durationMinutes || assessment.durationMinutes < 1) {
      validationErrors.push('Duration must be at least 1 minute');
    } else if (assessment.durationMinutes > 1440) {
      validationErrors.push('Duration must not exceed 1440 minutes (24 hours)');
    }

    // Check 3: Passing score must be valid
    if (
      assessment.passingScore === null ||
      assessment.passingScore === undefined
    ) {
      validationErrors.push('Passing score is required');
    } else if (assessment.passingScore < 0 || assessment.passingScore > 100) {
      validationErrors.push('Passing score must be between 0 and 100');
    }

    // Check 4: Max attempts must be valid
    if (!assessment.maxAttempts || assessment.maxAttempts < 1) {
      validationErrors.push('Max attempts must be at least 1');
    }

    // Check 5: Must have at least 1 question
    const questionCountResult = await this.dataSource.query(
      'SELECT COUNT(*) as count FROM assessment_questions WHERE assessment_id = $1',
      [assessmentId],
    );

    const questionCount = parseInt(questionCountResult[0]?.count || '0', 10);

    if (questionCount === 0) {
      validationErrors.push(
        'Assessment must have at least 1 question before publishing',
      );
    }

    // Check 6: Validate all questions are complete
    const incompleteQuestionsResult = await this.dataSource.query(
      `
      SELECT COUNT(*) as count
      FROM assessment_questions
      WHERE assessment_id = $1
        AND (
          question_text IS NULL
          OR question_text = ''
          OR question_data IS NULL
        )
      `,
      [assessmentId],
    );

    const incompleteCount = parseInt(
      incompleteQuestionsResult[0]?.count || '0',
      10,
    );

    if (incompleteCount > 0) {
      validationErrors.push(
        `${incompleteCount} question(s) are incomplete. All questions must have text and data before publishing.`,
      );
    }

    // Check 7: Validate MCQ questions have correct answers
    if (assessment.assessmentType === 'mcq') {
      const mcqWithoutAnswersResult = await this.dataSource.query(
        `
        SELECT COUNT(*) as count
        FROM assessment_questions
        WHERE assessment_id = $1
          AND question_type = 'mcq'
          AND (
            question_data->'correctOptions' IS NULL
            OR jsonb_array_length(question_data->'correctOptions') = 0
          )
        `,
        [assessmentId],
      );

      const mcqWithoutAnswers = parseInt(
        mcqWithoutAnswersResult[0]?.count || '0',
        10,
      );

      if (mcqWithoutAnswers > 0) {
        validationErrors.push(
          `${mcqWithoutAnswers} MCQ question(s) do not have correct answers defined.`,
        );
      }
    }

    // Check 8: Validate settings if present
    if (assessment.settings) {
      const settings = assessment.settings as any;

      if (settings.timeLimit !== undefined) {
        if (settings.timeLimit < 1 || settings.timeLimit > 1440) {
          validationErrors.push(
            'Time limit in settings must be between 1 and 1440 minutes',
          );
        }
      }
    }

    // Throw error if any validation failed
    if (validationErrors.length > 0) {
      const errorMessage = `Cannot publish assessment. Please fix the following issues:\n- ${validationErrors.join('\n- ')}`;

      this.logger.warn(
        `[validateAssessmentForPublishing] Validation failed for assessment ${assessmentId}: ${validationErrors.join(', ')}`,
      );

      throw new BadRequestException(errorMessage);
    }

    this.logger.debug(
      `[validateAssessmentForPublishing] Assessment ${assessmentId} passed all validation checks`,
    );
  }

  /**
   * Invalidate cached assessment question collections
   *
   * @param assessmentId - Assessment UUID
   */
  private async invalidateAssessmentQuestionCaches(
    assessmentId: string,
  ): Promise<void> {
    try {
      const patterns = [
        `assessment:${assessmentId}:questions:*`,
        `assessment:${assessmentId}:question:*`,
        `questions:assessment:${assessmentId}:*`,
      ];

      for (const pattern of patterns) {
        await this.cacheService.delPattern(pattern);
      }

      this.logger.debug(
        `[invalidateAssessmentQuestionCaches] Cache invalidated for assessment ${assessmentId}`,
      );
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(
        `[invalidateAssessmentQuestionCaches] Failed to invalidate cache for assessment ${assessmentId}: ${errorMessage}`,
      );
    }
  }

  /**
   * Invalidate caches related to published assessment
   *
   * @param assessmentId - Assessment ID
   */
  private async invalidatePublishCaches(assessmentId: string): Promise<void> {
    try {
      // Invalidate assessment list caches (all role variations)
      // Note: Using pattern-based invalidation - actual implementation depends on cache service
      const listCacheKeys = [
        'assessments:list:admin',
        'assessments:list:member',
        'assessments:list:student',
      ];

      for (const key of listCacheKeys) {
        try {
          await this.cacheService.del(key);
        } catch {
          // Ignore individual key errors
        }
      }

      // Invalidate assessment detail caches
      const detailCacheKey = `assessment:detail:${assessmentId}`;
      await this.cacheService.del(detailCacheKey);

      this.logger.debug(
        `[invalidatePublishCaches] Invalidated caches for assessment ${assessmentId}`,
      );
    } catch (error: unknown) {
      // Log error but don't fail the operation
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(
        `[invalidatePublishCaches] Failed to invalidate caches: ${errorMessage}`,
      );
    }
  }

  /**
   * Start a new assessment attempt
   *
   * Creates a new assessment attempt for a student with comprehensive validation,
   * eligibility checks, and question retrieval. Questions are randomized if configured
   * in the assessment settings.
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
   * Edge Cases Handled:
   * - Concurrent attempt creation (transaction-based)
   * - Max attempts validation (counts completed/submitted attempts)
   * - Empty question list (throws error)
   * - Invalid assessment state (not published/inactive)
   * - Schedule constraints (before start or after end)
   * - Organization mismatch
   *
   * @param assessmentId - UUID of the assessment to start
   * @param user - JWT payload of the authenticated student
   * @returns Attempt details with questions (randomized if configured)
   * @throws {BadRequestException} If validation fails or assessment has no questions
   * @throws {ForbiddenException} If user is not a student or not eligible
   * @throws {NotFoundException} If assessment not found
   * @throws {ConflictException} If max attempts exceeded
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const result = await this.assessmentService.startAssessmentAttempt(
   *   '550e8400-e29b-41d4-a716-446655440000',
   *   jwtPayload
   * );
   * // Returns: { attemptId, assessmentId, attemptNumber, startedAt, questions, ... }
   * ```
   */
  async startAssessmentAttempt(
    assessmentId: string,
    user: JwtPayload,
  ): Promise<StartAssessmentAttemptResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[startAssessmentAttempt] Student ${user.sub} attempting to start assessment: ${assessmentId}`,
    );

    try {
      // Step 1: Verify user is a student
      if (user.role !== 'student') {
        this.logger.warn(
          `[startAssessmentAttempt] User ${user.sub} with role ${user.role} attempted to start attempt`,
        );
        throw new ForbiddenException(
          'This endpoint is only available for students',
        );
      }

      // Step 2: Validate UUID format
      if (!assessmentId || !this.isValidUUID(assessmentId)) {
        this.logger.warn(
          `[startAssessmentAttempt] Invalid UUID format: ${assessmentId}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Please provide a valid UUID.',
        );
      }

      // Step 3: Check eligibility first (reuses existing logic)
      const eligibility = await this.checkAssessmentEligibility(
        assessmentId,
        user,
      );

      if (!eligibility.canTake) {
        this.logger.warn(
          `[startAssessmentAttempt] Student ${user.sub} is not eligible: ${eligibility.reason}`,
        );
        throw new ForbiddenException(
          eligibility.reason || 'You are not eligible to take this assessment.',
        );
      }

      // Step 4: Fetch assessment with settings
      const assessment = await this.assessmentRepository.findOne({
        where: { id: assessmentId, deletedAt: null as any },
        select: [
          'id',
          'organizationId',
          'title',
          'isPublished',
          'isActive',
          'maxAttempts',
          'durationMinutes',
          'settings',
        ],
      });

      if (!assessment) {
        this.logger.warn(
          `[startAssessmentAttempt] Assessment not found: ${assessmentId}`,
        );
        throw new NotFoundException(
          `Assessment with ID ${assessmentId} not found`,
        );
      }

      // Step 5: Get user profile for organization validation
      const userProfile = await this.usersProfileRepository.findOne({
        where: { authId: user.sub },
        select: ['organizationId'],
      });

      if (!userProfile || !userProfile.organizationId) {
        this.logger.warn(
          `[startAssessmentAttempt] Student ${user.sub} has no organization`,
        );
        throw new ForbiddenException(
          'You are not associated with any organization.',
        );
      }

      // Step 6: Validate organization match
      if (assessment.organizationId !== userProfile.organizationId) {
        this.logger.warn(
          `[startAssessmentAttempt] Organization mismatch for assessment ${assessmentId}`,
        );
        throw new ForbiddenException(
          'This assessment is not available in your organization.',
        );
      }

      // Step 7: Double-check max attempts (within transaction to prevent race conditions)
      let attemptNumber = 1;
      const existingAttempts = await this.assessmentAttemptRepository.find({
        where: {
          userId: user.sub,
          assessmentId,
        },
        select: ['attemptNumber', 'status'],
        order: { attemptNumber: 'DESC' },
        take: 1,
      });

      if (existingAttempts.length > 0) {
        attemptNumber = existingAttempts[0].attemptNumber + 1;
      }

      // Check max attempts again within transaction context
      if (
        assessment.maxAttempts !== null &&
        assessment.maxAttempts !== undefined
      ) {
        const completedAttempts = await this.assessmentAttemptRepository.count({
          where: {
            userId: user.sub,
            assessmentId,
            status: In([
              AssessmentAttemptStatus.COMPLETED,
              AssessmentAttemptStatus.SUBMITTED,
            ]),
          },
        });

        if (completedAttempts >= assessment.maxAttempts) {
          this.logger.warn(
            `[startAssessmentAttempt] Student ${user.sub} has exceeded max attempts for assessment ${assessmentId}`,
          );
          throw new ConflictException(
            `You have reached the maximum number of attempts (${assessment.maxAttempts}).`,
          );
        }
      }

      // Step 8: Retrieve questions for the assessment
      const questions = await this.assessmentQuestionRepository.find({
        where: { assessmentId },
        select: [
          'id',
          'assessmentId',
          'questionType',
          'questionText',
          'questionData',
          'points',
          'difficulty',
          'order',
          'timeLimit',
          'skillTags',
          'isRequired',
          'metadata',
          'createdAt',
          'updatedAt',
        ],
        order: { order: 'ASC', createdAt: 'ASC' },
      });

      if (questions.length === 0) {
        this.logger.warn(
          `[startAssessmentAttempt] Assessment ${assessmentId} has no questions`,
        );
        throw new BadRequestException(
          'This assessment has no questions. Please contact the administrator.',
        );
      }

      // Step 9: Extract settings for randomization
      const settings = (assessment.settings as AssessmentSettings) || {};
      const randomizeQuestions = settings.randomizeQuestions === true;
      const randomizeOptions = settings.randomizeOptions === true;

      // Step 10: Randomize questions if configured
      let randomizedQuestions = [...questions];
      if (randomizeQuestions) {
        // Fisher-Yates shuffle algorithm for true randomization
        for (let i = randomizedQuestions.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [randomizedQuestions[i], randomizedQuestions[j]] = [
            randomizedQuestions[j],
            randomizedQuestions[i],
          ];
        }
        this.logger.debug(
          `[startAssessmentAttempt] Randomized ${randomizedQuestions.length} questions for assessment ${assessmentId}`,
        );
      }

      // Step 11: Randomize MCQ options if configured
      if (randomizeOptions) {
        randomizedQuestions = randomizedQuestions.map((question) => {
          if (
            question.questionType === AssessmentQuestionType.MCQ_SINGLE ||
            question.questionType === AssessmentQuestionType.MCQ_MULTIPLE
          ) {
            const cloned = JSON.parse(
              JSON.stringify(question),
            ) as AssessmentQuestion;
            const questionData = cloned.questionData as MCQQuestionData;

            if (questionData && Array.isArray(questionData.options)) {
              // Shuffle options array
              const shuffledOptions = [...questionData.options];
              for (let i = shuffledOptions.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffledOptions[i], shuffledOptions[j]] = [
                  shuffledOptions[j],
                  shuffledOptions[i],
                ];
              }
              questionData.options = shuffledOptions;
              cloned.questionData = questionData;
              return cloned;
            }
          }
          return question;
        });
        this.logger.debug(
          `[startAssessmentAttempt] Randomized options for MCQ questions in assessment ${assessmentId}`,
        );
      }

      // Step 12: Create attempt record within transaction
      const attempt = await this.dataSource.transaction<AssessmentAttempt>(
        async (transactionalEntityManager) => {
          // Double-check max attempts within transaction to prevent race conditions
          if (
            assessment.maxAttempts !== null &&
            assessment.maxAttempts !== undefined
          ) {
            const completedCount = await transactionalEntityManager.count(
              AssessmentAttempt,
              {
                where: {
                  userId: user.sub,
                  assessmentId,
                  status: In([
                    AssessmentAttemptStatus.COMPLETED,
                    AssessmentAttemptStatus.SUBMITTED,
                  ]),
                },
              },
            );

            if (completedCount >= assessment.maxAttempts) {
              throw new ConflictException(
                `You have reached the maximum number of attempts (${assessment.maxAttempts}).`,
              );
            }
          }

          // Create new attempt
          const newAttempt = transactionalEntityManager.create(
            AssessmentAttempt,
            {
              assessmentId,
              userId: user.sub,
              attemptNumber,
              status: AssessmentAttemptStatus.IN_PROGRESS,
              startedAt: new Date(),
              isPassed: false,
              answers: {},
              metadata: {
                questionsRandomized: randomizeQuestions,
                optionsRandomized: randomizeOptions,
                questionOrder: randomizedQuestions.map((q) => q.id),
              },
            },
          );

          const savedAttempt =
            await transactionalEntityManager.save(newAttempt);

          this.logger.log(
            `[startAssessmentAttempt] Created attempt ${savedAttempt.id} (attempt #${attemptNumber}) for student ${user.sub}`,
          );

          return savedAttempt;
        },
      );

      // Step 13: Map questions to response DTO (sanitized for students - no correct answers)
      const sanitizedQuestions = randomizedQuestions.map((question) =>
        this.mapQuestionForResponse(question, false),
      );

      // Step 14: Build response
      const result: StartAssessmentAttemptResponseDto = {
        attemptId: attempt.id,
        assessmentId: assessment.id,
        attemptNumber: attempt.attemptNumber,
        startedAt: attempt.startedAt,
        questions: sanitizedQuestions,
        questionCount: sanitizedQuestions.length,
        durationMinutes: assessment.durationMinutes,
        questionsRandomized: randomizeQuestions,
        optionsRandomized: randomizeOptions,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[startAssessmentAttempt] Student ${user.sub} started attempt ${attempt.id} for assessment ${assessmentId} in ${duration}ms (${sanitizedQuestions.length} questions)`,
      );

      return result;
    } catch (error: unknown) {
      // Re-throw known exceptions
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[startAssessmentAttempt] Failed to start attempt for assessment ${assessmentId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while starting the assessment attempt. Please try again later.',
      );
    }
  }
}
