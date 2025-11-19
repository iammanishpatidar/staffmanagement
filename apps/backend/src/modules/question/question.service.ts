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
import { Repository, DataSource, QueryFailedError } from 'typeorm';
import {
  AssessmentQuestion,
  Assessment,
  AssessmentQuestionType,
  AssessmentQuestionDifficulty,
  type MCQQuestionData,
  type CodeQuestionData,
} from '@acme/database';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.interface.js';
import type {
  CreateQuestionDto,
  QuestionResponseDto,
  CreateQuestionResponseDto,
  UpdateQuestionDto,
  ExportQuestionsQueryDto,
} from './dto/question.dto.js';
import { QuestionExportFormat } from './dto/question.dto.js';

type ExportableQuestionRecord = {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  questionType: AssessmentQuestionType;
  difficulty: AssessmentQuestionDifficulty;
  questionText: string;
  order: number | null;
  points: number | null;
  timeLimit: number | null;
  isRequired: boolean;
  skillTags: string[];
  questionData: Record<string, unknown>;
  metadata: Record<string, unknown> | null;
  correctAnswers: string[] | null;
  createdAt: string;
  updatedAt: string;
};

type SerializedQuestionRecord = {
  assessmentId: string;
  assessmentTitle: string;
  questionId: string;
  questionText: string;
  questionType: AssessmentQuestionType;
  difficulty: AssessmentQuestionDifficulty;
  order: number | null;
  points: number | null;
  timeLimitSeconds: number | null;
  isRequired: boolean;
  skillTags: string[];
  questionData: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  correctAnswers?: string[] | null;
  metadata?: Record<string, unknown> | null;
};

interface QuestionExportOptions {
  includeMetadata: boolean;
  includeCorrectAnswers: boolean;
  format: QuestionExportFormat;
}

interface QuestionExportFile {
  filename: string;
  mimeType: string;
  content: Buffer;
}
import { CacheService } from '../../common/cache/cache.service.js';

/**
 * Question Service
 *
 * Production-ready service for assessment question management with comprehensive
 * business logic, error handling, and transaction support.
 *
 * Features:
 * - Full CRUD operations for assessment questions
 * - Authorization checks (assessment ownership)
 * - Question type-specific validation
 * - Comprehensive validation and error handling
 * - Transaction support for data integrity
 * - Caching for performance optimization
 * - Logging for monitoring and debugging
 *
 * @class QuestionService
 */
@Injectable()
export class QuestionService {
  private readonly logger = new Logger(QuestionService.name);

  constructor(
    @InjectRepository(AssessmentQuestion)
    private readonly questionRepository: Repository<AssessmentQuestion>,
    @InjectRepository(Assessment)
    private readonly assessmentRepository: Repository<Assessment>,
    private readonly dataSource: DataSource,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * Create assessment question(s)
   *
   * Creates one or more questions with comprehensive validation, authorization checks,
   * and type-specific data validation. All operations are performed within a
   * database transaction to ensure data integrity.
   *
   * Supports both single and bulk creation:
   * - Single: When questions array is not provided
   * - Bulk: When questions array is provided (max 50 questions)
   *
   * Business Rules:
   * - Assessment must exist
   * - User must have permission (admin or assessment creator)
   * - Question data must match question type
   * - MCQ questions must have at least 2 options
   * - Order must be unique within assessment if provided
   * - Points must be non-negative
   * - Time limit must be positive if provided
   *
   * @param createDto - Question creation data (single or bulk)
   * @param user - JWT payload of the authenticated user
   * @returns Created question(s) with all fields populated
   * @throws {BadRequestException} If validation fails or data is invalid
   * @throws {ForbiddenException} If user doesn't have access to assessment
   * @throws {NotFoundException} If assessment doesn't exist
   * @throws {ConflictException} If order is already taken
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example Single Question
   * ```typescript
   * const result = await this.questionService.createQuestion(
   *   { assessmentId: "...", questionType: "mcq_single", ... },
   *   jwtPayload
   * );
   * // Returns: { question: {...} }
   * ```
   *
   * @example Multiple Questions
   * ```typescript
   * const result = await this.questionService.createQuestion(
   *   { assessmentId: "...", questions: [{...}, {...}] },
   *   jwtPayload
   * );
   * // Returns: { questions: [...], count: 2 }
   * ```
   */
  async createQuestion(
    createDto: CreateQuestionDto,
    user: JwtPayload,
  ): Promise<CreateQuestionResponseDto> {
    const startTime = Date.now();
    const isBulk = createDto.questions && createDto.questions.length > 0;
    const questionCount = isBulk ? createDto.questions!.length : 1;

    this.logger.log(
      `[createQuestion] User ${user.sub} (${user.email}, role: ${user.role}) creating ${questionCount} question(s) for assessment ${createDto.assessmentId}`,
    );

    try {
      // Validate UUID format
      if (!this.isValidUUID(createDto.assessmentId)) {
        this.logger.warn(
          `[createQuestion] Invalid assessment ID format: ${createDto.assessmentId}`,
        );
        throw new BadRequestException(
          'Invalid assessment ID format. Must be a valid UUID.',
        );
      }

      // Check assessment exists and user has access
      await this.validateAssessmentAccess(createDto.assessmentId, user);

      // Handle bulk creation
      if (isBulk) {
        return await this.createMultipleQuestions(createDto, user, startTime);
      }

      // Handle single question creation
      return await this.createSingleQuestion(createDto, user, startTime);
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

        // Unique constraint violation (order)
        if (
          errorMessage.includes('unique') ||
          errorMessage.includes('duplicate')
        ) {
          if (errorMessage.includes('order')) {
            this.logger.warn(
              `[createQuestion] Order conflict: ${createDto.order} already exists in assessment ${createDto.assessmentId}`,
            );
            throw new ConflictException(
              `Order ${createDto.order} is already taken by another question in this assessment. Please use a different order or leave it empty for auto-ordering.`,
            );
          }
        }

        // Foreign key constraint violation
        if (
          errorMessage.includes('foreign key') ||
          errorMessage.includes('constraint')
        ) {
          this.logger.error(
            `[createQuestion] Database constraint violation: ${errorMessage}`,
          );
          throw new BadRequestException(
            'Invalid assessment reference. Please verify the assessment ID and try again.',
          );
        }
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[createQuestion] Failed to create question: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while creating question(s). Please try again later.',
      );
    }
  }

  /**
   * Create a single question
   *
   * Internal method for creating a single question.
   *
   * @param createDto - Question creation data
   * @param user - JWT payload of the authenticated user
   * @param startTime - Request start time for logging
   * @returns Created question response
   */
  private async createSingleQuestion(
    createDto: CreateQuestionDto,
    user: JwtPayload,
    startTime: number,
  ): Promise<CreateQuestionResponseDto> {
    this.logger.debug(
      `[createSingleQuestion] Question data: ${JSON.stringify({
        type: createDto.questionType,
        difficulty: createDto.difficulty,
        points: createDto.points,
        order: createDto.order,
      })}`,
    );

    // Validate question data based on type
    this.validateQuestionData(createDto.questionType, createDto.questionData);

    // Validate order uniqueness if provided
    if (createDto.order !== undefined && createDto.order !== null) {
      await this.validateOrderUniqueness(
        createDto.assessmentId,
        createDto.order,
      );
    }

    // Create question within transaction
    const question = await this.dataSource.transaction<AssessmentQuestion>(
      async (transactionalEntityManager) => {
        // Create question entity
        const newQuestion = transactionalEntityManager.create(
          AssessmentQuestion,
          {
            assessmentId: createDto.assessmentId,
            questionType: createDto.questionType,
            questionText: createDto.questionText.trim(),
            questionData: createDto.questionData || {},
            points: createDto.points ?? null,
            difficulty:
              createDto.difficulty || AssessmentQuestionDifficulty.MEDIUM,
            order: createDto.order ?? null,
            timeLimit: createDto.timeLimit ?? null,
            skillTags: createDto.skillTags || null,
            isRequired:
              createDto.isRequired !== undefined ? createDto.isRequired : false,
            metadata: createDto.metadata || {},
          },
        );

        // Save question
        const savedQuestion =
          await transactionalEntityManager.save(newQuestion);

        this.logger.log(
          `[createSingleQuestion] Question ${savedQuestion.id} created successfully`,
        );

        return savedQuestion;
      },
    );

    // Map to response DTO
    const questionDto = await this.mapToResponseDto(question);

    // Invalidate cache for assessment questions
    await this.invalidateAssessmentCache(createDto.assessmentId);

    const duration = Date.now() - startTime;
    this.logger.log(
      `[createSingleQuestion] Question ${question.id} created successfully in ${duration}ms`,
    );

    return { question: questionDto };
  }

  /**
   * Create multiple questions in bulk
   *
   * Internal method for creating multiple questions at once within a single transaction.
   *
   * @param createDto - Bulk question creation data
   * @param user - JWT payload of the authenticated user
   * @param startTime - Request start time for logging
   * @returns Created questions response
   */
  private async createMultipleQuestions(
    createDto: CreateQuestionDto,
    user: JwtPayload,
    startTime: number,
  ): Promise<CreateQuestionResponseDto> {
    const questions = createDto.questions!;
    this.logger.debug(
      `[createMultipleQuestions] Creating ${questions.length} questions`,
    );

    // Validate all questions before processing
    const validationErrors: string[] = [];
    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      try {
        // Validate question data based on type
        this.validateQuestionData(question.questionType, question.questionData);
      } catch (error: unknown) {
        const errorMsg =
          error instanceof Error ? error.message : 'Validation failed';
        validationErrors.push(`Question ${i + 1}: ${errorMsg}`);
      }
    }

    if (validationErrors.length > 0) {
      this.logger.warn(
        `[createMultipleQuestions] Validation errors: ${validationErrors.join('; ')}`,
      );
      throw new BadRequestException(
        `Validation failed for ${validationErrors.length} question(s):\n${validationErrors.join('\n')}`,
      );
    }

    // Check for duplicate orders in the request
    const orders = questions
      .map((q) => q.order)
      .filter((order) => order !== undefined && order !== null) as number[];

    if (orders.length > 0) {
      const duplicateOrders = orders.filter(
        (order, index) => orders.indexOf(order) !== index,
      );
      if (duplicateOrders.length > 0) {
        throw new BadRequestException(
          `Duplicate orders found in request: ${[...new Set(duplicateOrders)].join(', ')}. Each question must have a unique order.`,
        );
      }

      // Validate order uniqueness against existing questions
      for (const order of orders) {
        await this.validateOrderUniqueness(createDto.assessmentId, order);
      }
    }

    // Create all questions within a single transaction
    const createdQuestions = await this.dataSource.transaction<
      AssessmentQuestion[]
    >(async (transactionalEntityManager) => {
      const savedQuestions: AssessmentQuestion[] = [];

      for (const questionDto of questions) {
        // Create question entity
        const newQuestion = transactionalEntityManager.create(
          AssessmentQuestion,
          {
            assessmentId: createDto.assessmentId,
            questionType: questionDto.questionType,
            questionText: questionDto.questionText.trim(),
            questionData: questionDto.questionData || {},
            points: questionDto.points ?? null,
            difficulty:
              questionDto.difficulty || AssessmentQuestionDifficulty.MEDIUM,
            order: questionDto.order ?? null,
            timeLimit: questionDto.timeLimit ?? null,
            skillTags: questionDto.skillTags || null,
            isRequired:
              questionDto.isRequired !== undefined
                ? questionDto.isRequired
                : false,
            metadata: questionDto.metadata || {},
          },
        );

        // Save question
        const savedQuestion =
          await transactionalEntityManager.save(newQuestion);
        savedQuestions.push(savedQuestion);

        this.logger.debug(
          `[createMultipleQuestions] Question ${savedQuestion.id} created`,
        );
      }

      return savedQuestions;
    });

    // Map all questions to response DTOs
    const questionDtos = await Promise.all(
      createdQuestions.map((q) => this.mapToResponseDto(q)),
    );

    // Invalidate cache for assessment questions
    await this.invalidateAssessmentCache(createDto.assessmentId);

    const duration = Date.now() - startTime;
    this.logger.log(
      `[createMultipleQuestions] Successfully created ${createdQuestions.length} questions in ${duration}ms`,
    );

    return {
      questions: questionDtos,
      count: createdQuestions.length,
    };
  }

  /**
   * Validate assessment access
   *
   * Checks if the assessment exists and the user has permission to add
   * questions to it.
   *
   * Authorization Rules:
   * - Admin users can add questions to any assessment
   * - Member users can add questions to assessments they created
   *
   * @param assessmentId - Assessment UUID
   * @param user - JWT payload (guaranteed to be admin or member by RolesGuard)
   * @returns Assessment entity
   * @throws {NotFoundException} If assessment doesn't exist
   * @throws {ForbiddenException} If user doesn't have access to the assessment
   */
  private canIncludeCorrectAnswers(user: JwtPayload): boolean {
    return user.role === 'admin' || user.role === 'member';
  }

  private mapQuestionForExport(
    question: AssessmentQuestion,
  ): ExportableQuestionRecord {
    const points =
      question.points === null || question.points === undefined
        ? null
        : typeof question.points === 'number'
          ? Number(question.points)
          : parseFloat(String(question.points));

    const timeLimit =
      question.timeLimit === null || question.timeLimit === undefined
        ? null
        : Number(question.timeLimit);

    const skillTags =
      Array.isArray(question.skillTags) && question.skillTags.length > 0
        ? Array.from(
            new Set(
              question.skillTags
                .filter((tag) => typeof tag === 'string')
                .map((tag) => tag.trim())
                .filter((tag) => tag.length > 0),
            ),
          )
        : [];

    const questionData = this.cloneSerializable(
      question.questionData ?? ({} as Record<string, unknown>),
    ) as Record<string, unknown>;

    const metadataRaw = this.cloneSerializable(question.metadata);
    const metadata =
      metadataRaw && typeof metadataRaw === 'object'
        ? (metadataRaw as Record<string, unknown>)
        : null;

    const correctAnswers =
      question.isMCQ() && question.getCorrectAnswers()
        ? [...(question.getCorrectAnswers() ?? [])]
        : null;

    return {
      id: question.id,
      assessmentId: question.assessmentId,
      assessmentTitle: question.assessment?.title ?? 'Untitled Assessment',
      questionType: question.questionType,
      difficulty: question.difficulty,
      questionText: question.questionText,
      order: question.order ?? null,
      points: Number.isFinite(points as number) ? points : null,
      timeLimit: Number.isFinite(timeLimit as number) ? timeLimit : null,
      isRequired: question.isRequired,
      skillTags,
      questionData,
      metadata,
      correctAnswers,
      createdAt: question.createdAt.toISOString(),
      updatedAt: question.updatedAt.toISOString(),
    };
  }

  private serializeQuestionForExport(
    question: ExportableQuestionRecord,
    options: QuestionExportOptions,
  ): SerializedQuestionRecord {
    const serialized: SerializedQuestionRecord = {
      assessmentId: question.assessmentId,
      assessmentTitle: question.assessmentTitle,
      questionId: question.id,
      questionText: question.questionText,
      questionType: question.questionType,
      difficulty: question.difficulty,
      order: question.order,
      points: question.points,
      timeLimitSeconds: question.timeLimit,
      isRequired: question.isRequired,
      skillTags: [...question.skillTags],
      questionData: this.cloneSerializable(question.questionData) ?? {},
      createdAt: question.createdAt,
      updatedAt: question.updatedAt,
    };

    if (options.includeCorrectAnswers && question.correctAnswers) {
      serialized.correctAnswers = [...question.correctAnswers];
    }

    if (options.includeMetadata) {
      serialized.metadata =
        question.metadata && Object.keys(question.metadata).length > 0
          ? this.cloneSerializable(question.metadata)
          : null;
    }

    return serialized;
  }

  private generateCsvExport(
    questions: ExportableQuestionRecord[],
    options: QuestionExportOptions,
  ): string {
    const headerColumns: string[] = [
      'assessmentTitle',
      'assessmentId',
      'questionId',
      'questionType',
      'difficulty',
      'questionText',
      'order',
      'points',
      'timeLimitSeconds',
      'isRequired',
      'skillTags',
      'questionData',
    ];

    if (options.includeCorrectAnswers) {
      headerColumns.push('correctAnswers');
    }

    if (options.includeMetadata) {
      headerColumns.push('metadata');
    }

    headerColumns.push('createdAt', 'updatedAt');

    const rows = questions.map((question) => {
      const serialized = this.serializeQuestionForExport(question, options);

      const skillTags =
        serialized.skillTags.length > 0 ? serialized.skillTags.join('|') : '';

      const questionData =
        serialized.questionData &&
        Object.keys(serialized.questionData).length > 0
          ? JSON.stringify(serialized.questionData)
          : '{}';

      const rowValues: Array<unknown> = [
        serialized.assessmentTitle,
        serialized.assessmentId,
        serialized.questionId,
        serialized.questionType,
        serialized.difficulty,
        serialized.questionText,
        serialized.order,
        serialized.points,
        serialized.timeLimitSeconds,
        serialized.isRequired ? 'true' : 'false',
        skillTags,
        questionData,
      ];

      if (options.includeCorrectAnswers) {
        rowValues.push(
          serialized.correctAnswers && serialized.correctAnswers.length > 0
            ? serialized.correctAnswers.join('|')
            : '',
        );
      }

      if (options.includeMetadata) {
        rowValues.push(
          serialized.metadata ? JSON.stringify(serialized.metadata) : '{}',
        );
      }

      rowValues.push(serialized.createdAt, serialized.updatedAt);

      return rowValues.map((value) => this.escapeCsvValue(value)).join(',');
    });

    const headerLine = headerColumns
      .map((value) => this.escapeCsvValue(value))
      .join(',');

    return [headerLine, ...rows].join('\n');
  }

  private generateJsonExport(
    questions: ExportableQuestionRecord[],
    options: QuestionExportOptions,
  ): string {
    const serialized = questions.map((question) =>
      this.serializeQuestionForExport(question, options),
    );

    const payload = {
      generatedAt: new Date().toISOString(),
      totalQuestions: serialized.length,
      format: options.format,
      data: serialized,
    };

    return JSON.stringify(payload, null, 2);
  }

  private generatePdfExport(
    questions: ExportableQuestionRecord[],
    options: QuestionExportOptions,
  ): Buffer {
    const lines = this.buildPdfLines(questions, options);
    return this.generatePdfFromLines(lines);
  }

  private buildPdfLines(
    questions: ExportableQuestionRecord[],
    options: QuestionExportOptions,
  ): string[] {
    const lines: string[] = [];

    lines.push('Assessment Questions Export');
    lines.push(`Generated At: ${new Date().toISOString()}`);
    lines.push(`Total Questions: ${questions.length}`);
    lines.push('');

    questions.forEach((question, index) => {
      lines.push(`Question ${index + 1}`);
      lines.push(
        `  Assessment: ${question.assessmentTitle} (${question.assessmentId})`,
      );
      lines.push(
        `  Type: ${question.questionType} | Difficulty: ${question.difficulty}`,
      );
      lines.push(
        `  Required: ${question.isRequired ? 'Yes' : 'No'} | Order: ${
          question.order ?? '-'
        } | Points: ${question.points ?? 0}`,
      );

      if (question.timeLimit !== null && question.timeLimit !== undefined) {
        lines.push(`  Time Limit (seconds): ${question.timeLimit}`);
      }

      lines.push(`  Question: ${question.questionText}`);

      if (question.skillTags.length > 0) {
        lines.push(`  Skill Tags: ${question.skillTags.join(', ')}`);
      }

      if (
        options.includeCorrectAnswers &&
        question.correctAnswers &&
        question.correctAnswers.length > 0
      ) {
        lines.push(`  Correct Answers: ${question.correctAnswers.join(', ')}`);
      }

      if (options.includeMetadata && question.metadata) {
        lines.push(`  Metadata: ${JSON.stringify(question.metadata)}`);
      }

      lines.push(
        `  Created: ${question.createdAt} | Updated: ${question.updatedAt}`,
      );
      lines.push('');
    });

    return lines;
  }

  private generatePdfFromLines(lines: string[]): Buffer {
    const pageWidth = 612;
    const pageHeight = 792;
    const marginLeft = 56;
    const marginTop = 72;
    const marginBottom = 72;
    const lineHeight = 16;
    const usableHeight = pageHeight - marginTop - marginBottom;
    const maxLinesPerPage = Math.max(1, Math.floor(usableHeight / lineHeight));

    const wrappedLines =
      lines.length > 0
        ? lines.flatMap((line) => this.wrapTextForPdf(line, 95))
        : ['No question data available'];

    const builders: Array<() => string> = [];
    const addObject = (builder: () => string): number => {
      builders.push(builder);
      return builders.length;
    };

    const fontObjId = addObject(
      () => '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    );

    let pagesObjId = 0;
    const pageRefs: number[] = [];

    for (let i = 0; i < wrappedLines.length; i += maxLinesPerPage) {
      const pageLines = wrappedLines.slice(i, i + maxLinesPerPage);
      const contentStream = this.buildPdfContentStream(pageLines, {
        lineHeight,
        startX: marginLeft,
        startY: pageHeight - marginTop,
      });
      const contentLength = Buffer.byteLength(contentStream, 'utf-8');

      const contentObjId = addObject(
        () =>
          `<< /Length ${contentLength} >>\nstream\n${contentStream}\nendstream`,
      );

      const pageObjId = addObject(() =>
        [
          '<< /Type /Page',
          `/Parent ${pagesObjId} 0 R`,
          `/MediaBox [0 0 ${pageWidth} ${pageHeight}]`,
          '/Resources << /Font << /F1 ' + fontObjId + ' 0 R >> >>',
          `/Contents ${contentObjId} 0 R`,
          '>>',
        ].join('\n'),
      );

      pageRefs.push(pageObjId);
    }

    if (pageRefs.length === 0) {
      const contentStream = this.buildPdfContentStream([' '], {
        lineHeight,
        startX: marginLeft,
        startY: pageHeight - marginTop,
      });
      const contentLength = Buffer.byteLength(contentStream, 'utf-8');
      const contentObjId = addObject(
        () =>
          `<< /Length ${contentLength} >>\nstream\n${contentStream}\nendstream`,
      );
      const pageObjId = addObject(() =>
        [
          '<< /Type /Page',
          `/Parent ${pagesObjId} 0 R`,
          `/MediaBox [0 0 ${pageWidth} ${pageHeight}]`,
          '/Resources << /Font << /F1 ' + fontObjId + ' 0 R >> >>',
          `/Contents ${contentObjId} 0 R`,
          '>>',
        ].join('\n'),
      );
      pageRefs.push(pageObjId);
    }

    pagesObjId = addObject(() =>
      [
        '<< /Type /Pages',
        `/Count ${pageRefs.length}`,
        `/Kids [${pageRefs.map((id) => `${id} 0 R`).join(' ')}]`,
        '>>',
      ].join('\n'),
    );

    const catalogObjId = addObject(
      () => `<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`,
    );

    let pdfContent = '%PDF-1.4\n';
    const offsets = [0];

    for (let index = 0; index < builders.length; index++) {
      const objectId = index + 1;
      offsets.push(Buffer.byteLength(pdfContent, 'utf-8'));
      pdfContent += `${objectId} 0 obj\n${builders[index]()}\nendobj\n`;
    }

    const xrefOffset = Buffer.byteLength(pdfContent, 'utf-8');
    pdfContent += `xref\n0 ${builders.length + 1}\n`;
    pdfContent += '0000000000 65535 f \n';
    for (let index = 1; index <= builders.length; index++) {
      pdfContent += `${offsets[index].toString().padStart(10, '0')} 00000 n \n`;
    }
    pdfContent += `trailer\n<< /Size ${builders.length + 1} /Root ${catalogObjId} 0 R >>\n`;
    pdfContent += `startxref\n${xrefOffset}\n%%EOF`;

    return Buffer.from(pdfContent, 'utf-8');
  }

  private buildPdfContentStream(
    lines: string[],
    options: { lineHeight: number; startX: number; startY: number },
  ): string {
    const { lineHeight, startX, startY } = options;
    const sanitized =
      lines.length > 0 ? lines.map((line) => this.escapePdfText(line)) : [''];

    const parts: string[] = [
      'BT',
      '/F1 12 Tf',
      `${lineHeight} TL`,
      `${startX} ${startY} Td`,
    ];

    if (sanitized.length > 0) {
      parts.push(`(${sanitized[0]}) Tj`);
      for (let i = 1; i < sanitized.length; i++) {
        parts.push('T*');
        parts.push(`(${sanitized[i]}) Tj`);
      }
    }

    parts.push('ET');

    return parts.join('\n');
  }

  private wrapTextForPdf(text: string, maxLength: number): string[] {
    if (!text) {
      return [''];
    }

    const normalized = text.replace(/\s+/g, ' ').trim();

    if (normalized.length <= maxLength) {
      return [normalized];
    }

    const words = normalized.split(' ');
    const lines: string[] = [];
    let currentLine = '';

    for (const word of words) {
      if (currentLine.length === 0) {
        currentLine = word;
        continue;
      }

      const appended = `${currentLine} ${word}`;
      if (appended.length <= maxLength) {
        currentLine = appended;
        continue;
      }

      lines.push(currentLine);

      if (word.length > maxLength) {
        const segments = word.match(new RegExp(`.{1,${maxLength}}`, 'g')) ?? [
          word,
        ];
        for (let i = 0; i < segments.length - 1; i++) {
          lines.push(segments[i]);
        }
        currentLine = segments[segments.length - 1];
      } else {
        currentLine = word;
      }
    }

    if (currentLine.length > 0) {
      lines.push(currentLine);
    }

    return lines;
  }

  private escapePdfText(text: string): string {
    return text
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  private buildExportFilename(params: {
    format: QuestionExportFormat;
    prefix?: string;
    assessmentTitle?: string;
  }): string {
    const { format, prefix, assessmentTitle } = params;
    const basePrefix =
      prefix && prefix.trim().length > 0
        ? this.ensureFilenamePrefix(prefix)
        : assessmentTitle
          ? this.ensureFilenamePrefix(this.createFilenameSlug(assessmentTitle))
          : 'assessment-questions';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return `${basePrefix}-${timestamp}.${format}`;
  }

  private createFilenameSlug(value: string): string {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
  }

  private ensureFilenamePrefix(prefix: string): string {
    const sanitized = prefix
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '');

    return sanitized.length > 0
      ? sanitized.slice(0, 80)
      : 'assessment-questions';
  }

  private cloneSerializable<T>(value: T): T {
    if (value === undefined) {
      return value;
    }
    return JSON.parse(JSON.stringify(value)) as T;
  }

  private escapeCsvValue(value: unknown): string {
    if (value === null || value === undefined) {
      return '';
    }

    let stringValue: string;

    if (typeof value === 'string') {
      stringValue = value;
    } else if (
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      value instanceof Date
    ) {
      stringValue = String(value);
    } else {
      stringValue = JSON.stringify(value);
    }

    stringValue = stringValue.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    const shouldQuote =
      stringValue.includes(',') ||
      stringValue.includes('"') ||
      stringValue.includes('\n');

    const escaped = stringValue.replace(/"/g, '""');

    return shouldQuote ? `"${escaped}"` : escaped;
  }

  private async validateAssessmentAccess(
    assessmentId: string,
    user: JwtPayload,
  ): Promise<Assessment> {
    // Find assessment
    const assessment = await this.assessmentRepository.findOne({
      where: { id: assessmentId },
      select: ['id', 'organizationId', 'createdBy', 'title'],
    });

    if (!assessment) {
      this.logger.warn(
        `[validateAssessmentAccess] Assessment not found: ${assessmentId}`,
      );
      throw new NotFoundException(
        `Assessment with ID ${assessmentId} not found`,
      );
    }

    // Admin users have access to all assessments
    if (user.role === 'admin') {
      this.logger.debug(
        `[validateAssessmentAccess] Admin user ${user.sub} has access to all assessments`,
      );
      return assessment;
    }

    // For member users, check if they created the assessment
    if (user.role === 'member') {
      if (assessment.createdBy !== user.sub) {
        this.logger.warn(
          `[validateAssessmentAccess] Member user ${user.sub} tried to add question to assessment ${assessmentId} created by ${assessment.createdBy}`,
        );
        throw new ForbiddenException(
          'You do not have permission to add questions to this assessment. You can only add questions to assessments you created.',
        );
      }

      this.logger.debug(
        `[validateAssessmentAccess] Member user ${user.sub} has access to assessment ${assessmentId}`,
      );
      return assessment;
    }

    // This should never happen if RolesGuard is working correctly
    this.logger.warn(
      `[validateAssessmentAccess] User ${user.sub} with unexpected role "${user.role}" attempted to create question`,
    );
    throw new ForbiddenException(
      'You do not have permission to create questions. Only administrators and members can create questions.',
    );
  }

  /**
   * Validate question data based on question type
   *
   * Performs type-specific validation to ensure question data is valid.
   *
   * @param questionType - Type of the question
   * @param questionData - Question-specific data
   * @throws {BadRequestException} If question data is invalid for the given type
   */
  private validateQuestionData(
    questionType: AssessmentQuestionType,
    questionData?: any,
  ): void {
    // MCQ questions must have options
    if (
      questionType === AssessmentQuestionType.MCQ_SINGLE ||
      questionType === AssessmentQuestionType.MCQ_MULTIPLE
    ) {
      if (!questionData) {
        throw new BadRequestException(
          'MCQ questions must have questionData with options',
        );
      }

      const mcqData = questionData as MCQQuestionData;

      if (!mcqData.options || !Array.isArray(mcqData.options)) {
        throw new BadRequestException(
          'MCQ questions must have an options array in questionData',
        );
      }

      if (mcqData.options.length < 2) {
        throw new BadRequestException(
          'MCQ questions must have at least 2 options',
        );
      }

      if (mcqData.options.length > 10) {
        throw new BadRequestException(
          'MCQ questions cannot have more than 10 options',
        );
      }

      // Validate option IDs are unique
      const optionIds = mcqData.options.map((opt) => opt.id);
      const uniqueIds = new Set(optionIds);
      if (optionIds.length !== uniqueIds.size) {
        throw new BadRequestException(
          'MCQ option IDs must be unique within the question',
        );
      }

      // Validate correct answers if provided
      if (mcqData.correctAnswers && Array.isArray(mcqData.correctAnswers)) {
        if (mcqData.correctAnswers.length === 0) {
          throw new BadRequestException(
            'If correctAnswers is provided, it must have at least one answer',
          );
        }

        // Ensure all correct answers reference valid option IDs
        const invalidAnswers = mcqData.correctAnswers.filter(
          (answerId) => !optionIds.includes(answerId),
        );

        if (invalidAnswers.length > 0) {
          throw new BadRequestException(
            `Invalid correct answers: ${invalidAnswers.join(', ')}. All correct answers must reference valid option IDs.`,
          );
        }

        // For single choice, ensure only one correct answer
        if (
          questionType === AssessmentQuestionType.MCQ_SINGLE &&
          mcqData.correctAnswers.length > 1
        ) {
          throw new BadRequestException(
            'Single choice MCQ questions can only have one correct answer',
          );
        }
      }
    }

    // Code questions validation
    if (questionType === AssessmentQuestionType.CODE) {
      if (questionData) {
        const codeData = questionData as CodeQuestionData;

        // Validate test cases if provided
        if (codeData.testCases && Array.isArray(codeData.testCases)) {
          if (codeData.testCases.length === 0) {
            throw new BadRequestException(
              'If test cases are provided, at least one is required',
            );
          }

          if (codeData.testCases.length > 50) {
            throw new BadRequestException(
              'Code questions cannot have more than 50 test cases',
            );
          }
        }
      }
    }

    // Validation passes
    this.logger.debug(
      `[validateQuestionData] Question data validation passed for type: ${questionType}`,
    );
  }

  /**
   * Validate order uniqueness within assessment
   *
   * Checks if the order is already taken by another question in the same assessment.
   *
   * @param assessmentId - Assessment UUID
   * @param order - Order value to check
   * @param excludeQuestionId - Optional question ID to exclude from check (for updates)
   * @throws {ConflictException} If order is already taken
   */
  private async validateOrderUniqueness(
    assessmentId: string,
    order: number,
    excludeQuestionId?: string,
  ): Promise<void> {
    const existingQuestion = await this.questionRepository.findOne({
      where: {
        assessmentId,
        order,
      },
      select: ['id', 'order'],
    });

    if (existingQuestion) {
      // If excludeQuestionId is provided and matches, it's the same question being updated
      if (excludeQuestionId && existingQuestion.id === excludeQuestionId) {
        return; // Allow same question to keep its order
      }

      this.logger.warn(
        `[validateOrderUniqueness] Order ${order} already exists in assessment ${assessmentId}`,
      );
      throw new ConflictException(
        `Order ${order} is already taken by another question in this assessment. Please use a different order or leave it empty for auto-ordering.`,
      );
    }
  }

  /**
   * Map question entity to response DTO
   *
   * Converts the database entity to the API response format.
   *
   * @param question - Question entity
   * @returns Question response DTO
   */
  private async mapToResponseDto(
    question: AssessmentQuestion,
  ): Promise<QuestionResponseDto> {
    return {
      id: question.id,
      assessmentId: question.assessmentId,
      questionType: question.questionType,
      questionText: question.questionText,
      questionData: question.questionData,
      points: question.points,
      difficulty: question.difficulty,
      order: question.order,
      timeLimit: question.timeLimit,
      skillTags: question.skillTags,
      isRequired: question.isRequired,
      metadata: question.metadata,
      createdAt: question.createdAt,
      updatedAt: question.updatedAt,
    };
  }

  /**
   * Invalidate assessment question cache
   *
   * Removes cached question lists for the assessment.
   *
   * @param assessmentId - Assessment UUID
   */
  private async invalidateAssessmentCache(assessmentId: string): Promise<void> {
    try {
      const patterns = [
        // Assessment question cache patterns
        `assessment:${assessmentId}:questions:*`,
        `assessment:${assessmentId}:question:*`,
        `questions:assessment:${assessmentId}:*`,
        // Also invalidate assessment cache as question count may have changed
        `assessments:*`,
        `assessment:${assessmentId}:*`,
      ];

      for (const pattern of patterns) {
        await this.cacheService.delPattern(pattern);
      }

      this.logger.debug(
        `[invalidateAssessmentCache] Cache invalidated for assessment ${assessmentId}`,
      );
    } catch (error: unknown) {
      // Log but don't throw - cache invalidation failure shouldn't break the operation
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(
        `[invalidateAssessmentCache] Failed to invalidate cache: ${errorMessage}`,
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
   * Update an existing assessment question
   *
   * Updates a question with comprehensive validation, authorization checks,
   * and type-specific data validation. All operations are performed within a
   * database transaction to ensure data integrity.
   *
   * Business Rules:
   * - Question must exist
   * - User must have permission (admin or assessment creator)
   * - Question type cannot be changed (would invalidate question data)
   * - If question data is updated, it must match existing question type
   * - If order is changed, it must be unique within assessment
   * - All update validations apply (same as create)
   *
   * @param questionId - Question UUID to update
   * @param updateDto - Question update data (partial)
   * @param user - JWT payload of the authenticated user
   * @returns Updated question with all fields populated
   * @throws {BadRequestException} If validation fails or data is invalid
   * @throws {ForbiddenException} If user doesn't have access to assessment
   * @throws {NotFoundException} If question or assessment doesn't exist
   * @throws {ConflictException} If order is already taken by another question
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const updated = await this.questionService.updateQuestion(
   *   questionId,
   *   { points: 15, difficulty: 'hard' },
   *   jwtPayload
   * );
   * ```
   */
  async updateQuestion(
    questionId: string,
    updateDto: UpdateQuestionDto,
    user: JwtPayload,
  ): Promise<QuestionResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[updateQuestion] User ${user.sub} (${user.email}, role: ${user.role}) updating question ${questionId}`,
    );
    this.logger.debug(
      `[updateQuestion] Update data: ${JSON.stringify(updateDto)}`,
    );

    try {
      // Validate UUID format
      if (!this.isValidUUID(questionId)) {
        this.logger.warn(
          `[updateQuestion] Invalid question ID format: ${questionId}`,
        );
        throw new BadRequestException(
          'Invalid question ID format. Must be a valid UUID.',
        );
      }

      // Validate update data is not empty
      if (!updateDto || Object.keys(updateDto).length === 0) {
        this.logger.warn('[updateQuestion] Empty update data');
        throw new BadRequestException(
          'At least one field must be provided for update',
        );
      }

      // Find the existing question
      const existingQuestion = await this.questionRepository.findOne({
        where: { id: questionId },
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
        ],
      });

      if (!existingQuestion) {
        this.logger.warn(`[updateQuestion] Question not found: ${questionId}`);
        throw new NotFoundException(`Question with ID ${questionId} not found`);
      }

      this.logger.debug(
        `[updateQuestion] Found question ${questionId} for assessment ${existingQuestion.assessmentId}`,
      );

      // Check assessment exists and user has access
      await this.validateAssessmentAccess(existingQuestion.assessmentId, user);

      // Validate question data if provided (must match existing type)
      if (updateDto.questionData !== undefined) {
        this.validateQuestionData(
          existingQuestion.questionType,
          updateDto.questionData,
        );
      }

      // Validate order uniqueness if order is being changed
      if (
        updateDto.order !== undefined &&
        updateDto.order !== existingQuestion.order
      ) {
        if (updateDto.order !== null) {
          await this.validateOrderUniqueness(
            existingQuestion.assessmentId,
            updateDto.order,
            questionId, // Exclude current question from uniqueness check
          );
        }
      }

      // Update question within transaction
      const updatedQuestion =
        await this.dataSource.transaction<AssessmentQuestion>(
          async (transactionalEntityManager) => {
            // Merge update data with existing question
            const questionToUpdate = transactionalEntityManager.merge(
              AssessmentQuestion,
              existingQuestion,
              {
                ...(updateDto.questionText !== undefined && {
                  questionText: updateDto.questionText.trim(),
                }),
                ...(updateDto.questionData !== undefined && {
                  questionData: updateDto.questionData || {},
                }),
                ...(updateDto.points !== undefined && {
                  points: updateDto.points,
                }),
                ...(updateDto.difficulty !== undefined && {
                  difficulty: updateDto.difficulty,
                }),
                ...(updateDto.order !== undefined && {
                  order: updateDto.order,
                }),
                ...(updateDto.timeLimit !== undefined && {
                  timeLimit: updateDto.timeLimit,
                }),
                ...(updateDto.skillTags !== undefined && {
                  skillTags: updateDto.skillTags,
                }),
                ...(updateDto.isRequired !== undefined && {
                  isRequired: updateDto.isRequired,
                }),
                ...(updateDto.metadata !== undefined && {
                  metadata: updateDto.metadata || {},
                }),
              },
            );

            // Save updated question
            const saved =
              await transactionalEntityManager.save(questionToUpdate);

            this.logger.log(
              `[updateQuestion] Question ${questionId} updated successfully`,
            );

            return saved;
          },
        );

      // Map to response DTO
      const responseDto = await this.mapToResponseDto(updatedQuestion);

      // Invalidate cache for assessment questions
      await this.invalidateAssessmentCache(existingQuestion.assessmentId);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[updateQuestion] Question ${questionId} updated successfully in ${duration}ms`,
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

        // Unique constraint violation (order)
        if (
          errorMessage.includes('unique') ||
          errorMessage.includes('duplicate')
        ) {
          if (errorMessage.includes('order')) {
            this.logger.warn(
              `[updateQuestion] Order conflict during update: ${updateDto.order}`,
            );
            throw new ConflictException(
              `Order ${updateDto.order} is already taken by another question in this assessment. Please use a different order or leave it empty.`,
            );
          }
        }

        // Foreign key constraint violation
        if (
          errorMessage.includes('foreign key') ||
          errorMessage.includes('constraint')
        ) {
          this.logger.error(
            `[updateQuestion] Database constraint violation: ${errorMessage}`,
          );
          throw new BadRequestException(
            'Invalid data provided. Please verify all fields and try again.',
          );
        }
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[updateQuestion] Failed to update question: ${errorMessage}`,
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
   * Deletes a question with comprehensive validation, authorization checks,
   * and safety checks. Ensures referential integrity and prevents deletion
   * of questions that are part of completed assessments.
   *
   * Business Rules:
   * - Question must exist
   * - User must have permission (admin or assessment creator)
   * - Cannot delete questions if assessment has active attempts
   * - Deletion is permanent (hard delete)
   * - Operation is performed in a transaction
   * - Cache is invalidated after deletion
   *
   * Safety Features:
   * - Checks for active assessment attempts
   * - Validates user authorization
   * - Transaction-based for atomicity
   * - Comprehensive logging for audit trail
   * - Cache invalidation for consistency
   *
   * @param questionId - UUID of the question to delete
   * @param user - JWT payload of the authenticated user
   * @returns Success confirmation with deleted question details
   * @throws {BadRequestException} If validation fails
   * @throws {ForbiddenException} If user doesn't have permission
   * @throws {NotFoundException} If question doesn't exist
   * @throws {ConflictException} If question cannot be deleted (has attempts)
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * await this.questionService.deleteQuestion(
   *   "550e8400-e29b-41d4-a716-446655440000",
   *   jwtPayload
   * );
   * // Returns: { id: "...", message: "Question deleted successfully" }
   * ```
   */
  async deleteQuestion(
    questionId: string,
    user: JwtPayload,
  ): Promise<{ id: string; message: string; deletedAt: Date }> {
    const startTime = Date.now();

    this.logger.log(
      `[deleteQuestion] Starting deletion for question: ${questionId} by user: ${user.sub}`,
    );

    // Input validation
    if (!questionId || typeof questionId !== 'string') {
      this.logger.warn('[deleteQuestion] Invalid question ID provided');
      throw new BadRequestException(
        'Invalid question ID. Please provide a valid UUID.',
      );
    }

    try {
      // Step 1: Fetch the question with assessment details
      const question = await this.questionRepository.findOne({
        where: { id: questionId },
        relations: ['assessment'],
        select: [
          'id',
          'assessmentId',
          'questionType',
          'questionText',
          'order',
          'createdAt',
        ],
      });

      if (!question) {
        this.logger.warn(`[deleteQuestion] Question not found: ${questionId}`);
        throw new NotFoundException(`Question with ID ${questionId} not found`);
      }

      this.logger.debug(
        `[deleteQuestion] Question found: ${question.id}, Type: ${question.questionType}, Assessment: ${question.assessmentId}`,
      );

      // Step 2: Validate user has access to the assessment
      await this.validateAssessmentAccess(question.assessmentId, user);

      this.logger.debug(
        `[deleteQuestion] User ${user.sub} authorized to delete question ${questionId}`,
      );

      // Step 3: Check if assessment has any active or completed attempts
      // This prevents deletion of questions that are part of assessment attempts
      const attemptCount = await this.dataSource.query(
        `
        SELECT COUNT(*) as count
        FROM assessment_attempts
        WHERE assessment_id = $1
        AND status IN ('in_progress', 'completed', 'submitted')
        LIMIT 1
      `,
        [question.assessmentId],
      );

      const hasAttempts = attemptCount[0]?.count > 0;

      if (hasAttempts) {
        this.logger.warn(
          `[deleteQuestion] Cannot delete question ${questionId} - assessment has active/completed attempts`,
        );
        throw new ConflictException(
          'Cannot delete this question because the assessment has active or completed attempts. ' +
            'Deleting questions would invalidate existing assessment results.',
        );
      }

      // Step 4: Check if question has any responses (additional safety check)
      const responseCount = await this.dataSource.query(
        `
        SELECT COUNT(*) as count
        FROM assessment_responses
        WHERE question_id = $1
        LIMIT 1
      `,
        [questionId],
      );

      const hasResponses = responseCount[0]?.count > 0;

      if (hasResponses) {
        this.logger.warn(
          `[deleteQuestion] Cannot delete question ${questionId} - has student responses`,
        );
        throw new ConflictException(
          'Cannot delete this question because it has student responses. ' +
            'Deleting questions with responses would compromise assessment integrity.',
        );
      }

      // Step 5: Perform deletion in a transaction
      await this.dataSource.transaction(async (transactionalEntityManager) => {
        // Delete the question (hard delete)
        await transactionalEntityManager.delete(AssessmentQuestion, {
          id: questionId,
        });

        this.logger.log(
          `[deleteQuestion] Question ${questionId} deleted from database`,
        );

        // Update assessment's totalQuestions count if needed
        if (question.assessment) {
          const remainingQuestionsCount =
            await transactionalEntityManager.count(AssessmentQuestion, {
              where: { assessmentId: question.assessmentId },
            });

          await transactionalEntityManager.update(
            Assessment,
            { id: question.assessmentId },
            { totalQuestions: remainingQuestionsCount },
          );

          this.logger.debug(
            `[deleteQuestion] Updated assessment ${question.assessmentId} totalQuestions to ${remainingQuestionsCount}`,
          );
        }
      });

      // Step 6: Invalidate cache for assessment questions
      await this.invalidateAssessmentCache(question.assessmentId);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[deleteQuestion] Question ${questionId} deleted successfully in ${duration}ms`,
      );

      return {
        id: questionId,
        message: 'Question deleted successfully',
        deletedAt: new Date(),
      };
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

        // Foreign key constraint violation
        if (
          errorMessage.includes('foreign key') ||
          errorMessage.includes('constraint')
        ) {
          this.logger.error(
            `[deleteQuestion] Database constraint violation: ${errorMessage}`,
          );
          throw new ConflictException(
            'Cannot delete this question due to existing dependencies. ' +
              'Please ensure the question is not referenced by other records.',
          );
        }
      }

      // Log and throw unexpected errors
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[deleteQuestion] Failed to delete question: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while deleting the question. Please try again later.',
      );
    }
  }

  /**
   * Export assessment questions to CSV/JSON/PDF
   *
   * Generates a downloadable snapshot of assessment questions. Administrators can
   * export all questions, while members are restricted to assessments they created.
   * Supports CSV, JSON, and PDF formats with optional metadata and answer inclusion.
   *
   * @param query - Export configuration (format, filters, feature flags)
   * @param user - Authenticated user payload
   * @returns Export file metadata and binary payload
   * @throws {BadRequestException} If the export format is invalid
   * @throws {ForbiddenException} If the user lacks permission to export requested data
   * @throws {NotFoundException} If no questions match the export filters
   * @throws {InternalServerErrorException} For unexpected errors
   */
  async exportQuestions(
    query: ExportQuestionsQueryDto,
    user: JwtPayload,
  ): Promise<QuestionExportFile> {
    const startTime = Date.now();
    const {
      format,
      assessmentId,
      includeMetadata = true,
      includeCorrectAnswers = false,
      filenamePrefix,
    } = query;

    this.logger.log(
      `[exportQuestions] User ${user.sub} (${user.email}, role: ${user.role}) exporting questions in ${format} format${assessmentId ? ` for assessment ${assessmentId}` : ''}`,
    );

    try {
      let targetAssessmentTitle: string | undefined;

      if (assessmentId) {
        const assessment = await this.validateAssessmentAccess(
          assessmentId,
          user,
        );
        targetAssessmentTitle = assessment.title;
      }

      const queryBuilder = this.questionRepository
        .createQueryBuilder('question')
        .leftJoinAndSelect('question.assessment', 'assessment')
        .where('assessment.deletedAt IS NULL');

      if (assessmentId) {
        queryBuilder.andWhere('question.assessmentId = :assessmentId', {
          assessmentId,
        });
      } else if (user.role === 'member') {
        queryBuilder.andWhere('assessment.createdBy = :createdBy', {
          createdBy: user.sub,
        });
      }

      const questions = await queryBuilder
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
          'assessment.id',
          'assessment.title',
          'assessment.createdBy',
        ])
        .orderBy('assessment.title', 'ASC')
        .addOrderBy('question.order', 'ASC', 'NULLS LAST')
        .addOrderBy('question.createdAt', 'ASC')
        .getMany();

      if (questions.length === 0) {
        throw new NotFoundException(
          assessmentId
            ? 'No questions found for the specified assessment.'
            : 'No assessment questions are available for export.',
        );
      }

      const normalizedQuestions = questions.map((question) =>
        this.mapQuestionForExport(question),
      );

      const exportOptions: QuestionExportOptions = {
        includeMetadata,
        includeCorrectAnswers:
          includeCorrectAnswers && this.canIncludeCorrectAnswers(user),
        format,
      };

      const filename = this.buildExportFilename({
        format,
        prefix: filenamePrefix,
        assessmentTitle: targetAssessmentTitle,
      });

      const mimeTypes: Record<QuestionExportFormat, string> = {
        [QuestionExportFormat.CSV]: 'text/csv; charset=utf-8',
        [QuestionExportFormat.JSON]: 'application/json',
        [QuestionExportFormat.PDF]: 'application/pdf',
      };

      let content: Buffer;

      switch (format) {
        case QuestionExportFormat.CSV: {
          const csvContent = this.generateCsvExport(
            normalizedQuestions,
            exportOptions,
          );
          content = Buffer.from(`\uFEFF${csvContent}`, 'utf-8');
          break;
        }
        case QuestionExportFormat.JSON: {
          const jsonContent = this.generateJsonExport(
            normalizedQuestions,
            exportOptions,
          );
          content = Buffer.from(jsonContent, 'utf-8');
          break;
        }
        case QuestionExportFormat.PDF: {
          content = this.generatePdfExport(normalizedQuestions, exportOptions);
          break;
        }
        default: {
          throw new BadRequestException(
            `Unsupported export format: ${String(format)}`,
          );
        }
      }

      const duration = Date.now() - startTime;
      this.logger.log(
        `[exportQuestions] Exported ${normalizedQuestions.length} question(s) in ${duration}ms as ${format.toUpperCase()}`,
      );

      return {
        filename,
        mimeType: mimeTypes[format],
        content,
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
        `[exportQuestions] Failed to export questions: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'Failed to export assessment questions. Please try again later.',
      );
    }
  }

  /**
   * Get single assessment question by ID
   *
   * Retrieves the complete details for a specific assessment question with
   * authorization checks and comprehensive logging.
   *
   * @param questionId - Question UUID
   * @param user - Authenticated user payload
   * @returns Question details
   * @throws {BadRequestException} If question ID format is invalid
   * @throws {NotFoundException} If question does not exist
   * @throws {ForbiddenException} If user lacks permission to view the question
   * @throws {InternalServerErrorException} For unexpected errors
   */
  async getQuestionById(
    questionId: string,
    user: JwtPayload,
  ): Promise<QuestionResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[getQuestionById] User ${user.sub} (${user.email}, role: ${user.role}) retrieving question ${questionId}`,
    );

    try {
      if (!this.isValidUUID(questionId)) {
        this.logger.warn(
          `[getQuestionById] Invalid question ID format: ${questionId}`,
        );
        throw new BadRequestException(
          'Invalid question ID format. Must be a valid UUID.',
        );
      }

      const question = await this.questionRepository.findOne({
        where: { id: questionId },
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

      if (!question) {
        this.logger.warn(`[getQuestionById] Question not found: ${questionId}`);
        throw new NotFoundException(`Question with ID ${questionId} not found`);
      }

      await this.validateAssessmentAccess(question.assessmentId, user);

      const responseDto = await this.mapToResponseDto(question);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[getQuestionById] Question ${questionId} retrieved successfully in ${duration}ms by user ${user.sub}`,
      );

      return responseDto;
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
        `[getQuestionById] Failed to retrieve question ${questionId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving the question. Please try again later.',
      );
    }
  }
}
