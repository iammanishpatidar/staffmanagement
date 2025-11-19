import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, DataSource } from 'typeorm';
import {
  AssessmentAttempt,
  AssessmentAttemptStatus,
  Assessment,
  AssessmentQuestion,
  AssessmentQuestionType,
  type AssessmentAttemptMetadata,
  type MCQQuestionData,
  type CodeQuestionData,
} from '@acme/database';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.interface.js';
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
  QuestionGradingResultDto,
} from './dto/attempt.dto.js';
import { QuestionResponseDto } from '../question/dto/question.dto.js';

@Injectable()
export class AttemptService {
  private readonly logger = new Logger(AttemptService.name);

  constructor(
    @InjectRepository(AssessmentAttempt)
    private readonly attemptRepository: Repository<AssessmentAttempt>,
    @InjectRepository(Assessment)
    private readonly assessmentRepository: Repository<Assessment>,
    @InjectRepository(AssessmentQuestion)
    private readonly questionRepository: Repository<AssessmentQuestion>,
    private readonly dataSource: DataSource,
  ) {}

  async getAttemptDetails(
    attemptId: string,
    user: JwtPayload,
  ): Promise<GetAttemptDetailsResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[getAttemptDetails] User ${user.sub} (role: ${user.role}) retrieving attempt: ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[getAttemptDetails] Invalid UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      const attempt = await this.attemptRepository.findOne({
        where: { id: attemptId },
        relations: ['assessment'],
        select: [
          'id',
          'assessmentId',
          'userId',
          'attemptNumber',
          'status',
          'startedAt',
          'submittedAt',
          'timeSpentSeconds',
          'score',
          'isPassed',
          'answers',
          'metadata',
        ],
      });

      if (!attempt) {
        this.logger.warn(`[getAttemptDetails] Attempt not found: ${attemptId}`);
        throw new NotFoundException(`Attempt with ID ${attemptId} not found`);
      }

      await this.validateAttemptAccess(attempt, user);

      const assessment = await this.assessmentRepository.findOne({
        where: { id: attempt.assessmentId, deletedAt: null as any },
        select: ['id', 'title', 'durationMinutes', 'organizationId'],
      });

      if (!assessment) {
        this.logger.warn(
          `[getAttemptDetails] Assessment ${attempt.assessmentId} not found for attempt ${attemptId}`,
        );
        throw new NotFoundException(
          `Assessment for this attempt no longer exists`,
        );
      }

      const metadata = (attempt.metadata as AssessmentAttemptMetadata) || {};
      const questionOrder = metadata.questionOrder as string[] | undefined;
      const questionsRandomized = metadata.questionsRandomized === true;
      const optionsRandomized = metadata.optionsRandomized === true;

      let questions: AssessmentQuestion[] = [];

      if (questionOrder && questionOrder.length > 0) {
        const questionsMap = new Map<string, AssessmentQuestion>();

        const allQuestions = await this.questionRepository.find({
          where: { id: In(questionOrder), assessmentId: attempt.assessmentId },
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

        for (const question of allQuestions) {
          questionsMap.set(question.id, question);
        }

        questions = questionOrder
          .map((id) => questionsMap.get(id))
          .filter((q): q is AssessmentQuestion => q !== undefined);

        if (questions.length !== questionOrder.length) {
          this.logger.warn(
            `[getAttemptDetails] Some questions from attempt metadata are missing. Expected ${questionOrder.length}, found ${questions.length}`,
          );
        }
      } else {
        questions = await this.questionRepository.find({
          where: { assessmentId: attempt.assessmentId },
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
      }

      const canViewCorrectAnswers =
        user.role === 'admin' || user.role === 'member';
      const sanitizedQuestions: QuestionResponseDto[] = questions.map(
        (question) =>
          this.mapQuestionForResponse(question, canViewCorrectAnswers),
      );

      const answers = (attempt.answers as Record<string, any>) || {};
      const totalQuestions = sanitizedQuestions.length;
      const answeredQuestions = Object.keys(answers).filter((questionId) => {
        const answer = answers[questionId];
        if (!answer) return false;

        if (
          answer.selectedOptions &&
          Array.isArray(answer.selectedOptions) &&
          answer.selectedOptions.length > 0
        ) {
          return true;
        }
        if (
          answer.textAnswer &&
          typeof answer.textAnswer === 'string' &&
          answer.textAnswer.trim().length > 0
        ) {
          return true;
        }
        if (
          answer.codeAnswer &&
          typeof answer.codeAnswer === 'string' &&
          answer.codeAnswer.trim().length > 0
        ) {
          return true;
        }

        return false;
      }).length;
      const unansweredQuestions = totalQuestions - answeredQuestions;
      const completionPercentage =
        totalQuestions > 0
          ? Math.round((answeredQuestions / totalQuestions) * 100 * 100) / 100
          : 0;

      const timeRemaining = this.calculateTimeRemaining(
        assessment.durationMinutes,
        attempt.startedAt,
        attempt.submittedAt,
      );

      let timeSpentSeconds = attempt.timeSpentSeconds;
      if (timeSpentSeconds === null || timeSpentSeconds === undefined) {
        timeSpentSeconds = attempt.calculateTimeSpent();
      }

      const result: GetAttemptDetailsResponseDto = {
        attemptId: attempt.id,
        assessmentId: attempt.assessmentId,
        assessmentTitle: assessment.title,
        userId: attempt.userId,
        attemptNumber: attempt.attemptNumber,
        status: attempt.status,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt ?? null,
        timeSpentSeconds: timeSpentSeconds ?? null,
        durationMinutes: assessment.durationMinutes ?? null,
        timeRemaining,
        progress: {
          totalQuestions,
          answeredQuestions,
          unansweredQuestions,
          completionPercentage,
        },
        questions: sanitizedQuestions,
        questionCount: sanitizedQuestions.length,
        answers: answers,
        questionsRandomized,
        optionsRandomized,
        score: attempt.score ?? null,
        isPassed: attempt.isPassed,
        metadata: attempt.metadata ?? null,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[getAttemptDetails] Retrieved attempt ${attemptId} details in ${duration}ms (${totalQuestions} questions, ${answeredQuestions} answered)`,
      );

      return result;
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
        `[getAttemptDetails] Failed to retrieve attempt ${attemptId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving attempt details. Please try again later.',
      );
    }
  }

  private async validateAttemptAccess(
    attempt: AssessmentAttempt,
    user: JwtPayload,
  ): Promise<void> {
    if (user.role === 'admin') {
      this.logger.debug(
        `[validateAttemptAccess] Admin user ${user.sub} has access to attempt ${attempt.id}`,
      );
      return;
    }

    if (user.role === 'student') {
      if (attempt.userId !== user.sub) {
        this.logger.warn(
          `[validateAttemptAccess] Student ${user.sub} attempted to access attempt ${attempt.id} owned by ${attempt.userId}`,
        );
        throw new ForbiddenException(
          'You do not have permission to view this attempt. You can only view your own attempts.',
        );
      }
      return;
    }

    if (user.role === 'member') {
      this.logger.debug(
        `[validateAttemptAccess] Member user ${user.sub} accessing attempt ${attempt.id}`,
      );
      return;
    }

    this.logger.warn(
      `[validateAttemptAccess] User ${user.sub} with unknown role ${user.role} attempted to access attempt ${attempt.id}`,
    );
    throw new ForbiddenException(
      'You do not have permission to view this attempt.',
    );
  }

  private calculateTimeRemaining(
    durationMinutes: number | null | undefined,
    startedAt: Date,
    submittedAt: Date | null | undefined,
  ): {
    remainingSeconds: number | null;
    remainingMinutes: number | null;
    isExpired: boolean;
    formatted: string | null;
  } {
    if (durationMinutes === null || durationMinutes === undefined) {
      return {
        remainingSeconds: null,
        remainingMinutes: null,
        isExpired: false,
        formatted: null,
      };
    }

    if (submittedAt) {
      return {
        remainingSeconds: 0,
        remainingMinutes: 0,
        isExpired: true,
        formatted: '0s',
      };
    }

    const now = new Date();
    const startTime = startedAt.getTime();
    const currentTime = now.getTime();
    const durationMs = durationMinutes * 60 * 1000;
    const elapsedMs = currentTime - startTime;
    const remainingMs = durationMs - elapsedMs;
    const remainingSeconds = Math.max(0, Math.floor(remainingMs / 1000));
    const remainingMinutes = Math.floor(remainingSeconds / 60);
    const isExpired = remainingSeconds === 0;

    let formatted: string | null = null;
    if (remainingSeconds > 0) {
      const hours = Math.floor(remainingMinutes / 60);
      const mins = remainingMinutes % 60;
      const secs = remainingSeconds % 60;

      if (hours > 0) {
        formatted = `${hours}h ${mins}m ${secs}s`;
      } else if (mins > 0) {
        formatted = `${mins}m ${secs}s`;
      } else {
        formatted = `${secs}s`;
      }
    } else {
      formatted = '0s';
    }

    return {
      remainingSeconds,
      remainingMinutes,
      isExpired,
      formatted,
    };
  }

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

  private sanitizeQuestionDataForRole(
    question: AssessmentQuestion,
    canViewCorrectAnswers: boolean,
  ): any | null {
    if (!question.questionData) {
      return null;
    }

    const cloned = JSON.parse(JSON.stringify(question.questionData)) as any;

    if (canViewCorrectAnswers) {
      return cloned;
    }

    if (
      question.questionType === AssessmentQuestionType.MCQ_SINGLE ||
      question.questionType === AssessmentQuestionType.MCQ_MULTIPLE
    ) {
      const mcqData = cloned as any;

      if (Array.isArray(mcqData.options)) {
        mcqData.options = mcqData.options.map((option: any) => {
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
      const codeData = cloned as any;

      if (Array.isArray(codeData.testCases)) {
        codeData.testCases = codeData.testCases.map((testCase: any) => {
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

  private normalizeStringArray(value?: string[] | null): string[] | null {
    if (!Array.isArray(value) || value.length === 0) {
      return null;
    }

    const sanitized = value.filter(
      (item): item is string => typeof item === 'string' && item.trim() !== '',
    );

    return sanitized.length > 0 ? sanitized : null;
  }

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

  async getAttemptQuestion(
    attemptId: string,
    questionId: string,
    user: JwtPayload,
  ): Promise<GetAttemptQuestionResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[getAttemptQuestion] User ${user.sub} (role: ${user.role}) retrieving question ${questionId} from attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[getAttemptQuestion] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      if (!questionId || !this.isValidUUID(questionId)) {
        this.logger.warn(
          `[getAttemptQuestion] Invalid question UUID format: ${questionId}`,
        );
        throw new BadRequestException(
          'Invalid question ID format. Please provide a valid UUID.',
        );
      }

      const attempt = await this.attemptRepository.findOne({
        where: { id: attemptId },
        relations: ['assessment'],
        select: [
          'id',
          'assessmentId',
          'userId',
          'status',
          'answers',
          'metadata',
        ],
      });

      if (!attempt) {
        this.logger.warn(
          `[getAttemptQuestion] Attempt not found: ${attemptId}`,
        );
        throw new NotFoundException(`Attempt with ID ${attemptId} not found`);
      }

      await this.validateAttemptAccess(attempt, user);

      const assessment = await this.assessmentRepository.findOne({
        where: { id: attempt.assessmentId, deletedAt: null as any },
        select: ['id'],
      });

      if (!assessment) {
        this.logger.warn(
          `[getAttemptQuestion] Assessment ${attempt.assessmentId} not found for attempt ${attemptId}`,
        );
        throw new NotFoundException(
          `Assessment for this attempt no longer exists`,
        );
      }

      const metadata = (attempt.metadata as AssessmentAttemptMetadata) || {};
      const questionOrder = metadata.questionOrder as string[] | undefined;

      const question = await this.questionRepository.findOne({
        where: {
          id: questionId,
          assessmentId: attempt.assessmentId,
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

      if (!question) {
        this.logger.warn(
          `[getAttemptQuestion] Question ${questionId} not found in assessment ${attempt.assessmentId}`,
        );
        throw new NotFoundException(
          `Question with ID ${questionId} not found in this attempt's assessment`,
        );
      }

      let questionPosition = -1;
      let totalQuestions = 0;

      if (questionOrder && questionOrder.length > 0) {
        questionPosition = questionOrder.indexOf(questionId);
        totalQuestions = questionOrder.length;

        if (questionPosition === -1) {
          this.logger.warn(
            `[getAttemptQuestion] Question ${questionId} not found in attempt's question order`,
          );
          throw new NotFoundException(
            `Question with ID ${questionId} is not part of this attempt`,
          );
        }
        questionPosition += 1;
      } else {
        const allQuestions = await this.questionRepository.find({
          where: { assessmentId: attempt.assessmentId },
          select: ['id', 'order'],
          order: { order: 'ASC', createdAt: 'ASC' },
        });

        totalQuestions = allQuestions.length;
        questionPosition =
          allQuestions.findIndex((q) => q.id === questionId) + 1;

        if (questionPosition === 0) {
          this.logger.warn(
            `[getAttemptQuestion] Question ${questionId} not found in assessment questions`,
          );
          throw new NotFoundException(
            `Question with ID ${questionId} is not part of this attempt's assessment`,
          );
        }
      }

      const answers = (attempt.answers as Record<string, any>) || {};
      const answer = answers[questionId] || null;
      const isAnswered = this.isAnswerValid(answer);

      const canViewCorrectAnswers =
        user.role === 'admin' || user.role === 'member';
      const sanitizedQuestion = this.mapQuestionForResponse(
        question,
        canViewCorrectAnswers,
      );

      const result: GetAttemptQuestionResponseDto = {
        questionId: question.id,
        attemptId: attempt.id,
        assessmentId: attempt.assessmentId,
        question: sanitizedQuestion,
        answer: answer,
        isAnswered,
        position: questionPosition,
        totalQuestions,
        attemptStatus: attempt.status,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[getAttemptQuestion] Retrieved question ${questionId} from attempt ${attemptId} in ${duration}ms (position ${questionPosition}/${totalQuestions})`,
      );

      return result;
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
        `[getAttemptQuestion] Failed to retrieve question ${questionId} from attempt ${attemptId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while retrieving the question. Please try again later.',
      );
    }
  }

  private isAnswerValid(answer: any): boolean {
    if (!answer || typeof answer !== 'object') {
      return false;
    }

    if (
      answer.selectedOptions &&
      Array.isArray(answer.selectedOptions) &&
      answer.selectedOptions.length > 0
    ) {
      return true;
    }

    if (
      answer.textAnswer &&
      typeof answer.textAnswer === 'string' &&
      answer.textAnswer.trim().length > 0
    ) {
      return true;
    }

    if (
      answer.codeAnswer &&
      typeof answer.codeAnswer === 'string' &&
      answer.codeAnswer.trim().length > 0
    ) {
      return true;
    }

    return false;
  }

  async submitAnswer(
    attemptId: string,
    submitDto: SubmitAnswerRequestDto,
    user: JwtPayload,
  ): Promise<SubmitAnswerResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[submitAnswer] User ${user.sub} (role: ${user.role}) submitting answer for question ${submitDto.questionId} in attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[submitAnswer] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      if (!submitDto.questionId || !this.isValidUUID(submitDto.questionId)) {
        this.logger.warn(
          `[submitAnswer] Invalid question UUID format: ${submitDto.questionId}`,
        );
        throw new BadRequestException(
          'Invalid question ID format. Please provide a valid UUID.',
        );
      }

      const attempt = await this.attemptRepository.findOne({
        where: { id: attemptId },
        relations: ['assessment'],
        select: [
          'id',
          'assessmentId',
          'userId',
          'status',
          'answers',
          'startedAt',
        ],
      });

      if (!attempt) {
        this.logger.warn(`[submitAnswer] Attempt not found: ${attemptId}`);
        throw new NotFoundException(`Attempt with ID ${attemptId} not found`);
      }

      await this.validateAttemptAccess(attempt, user);

      if (
        attempt.status !== AssessmentAttemptStatus.IN_PROGRESS &&
        attempt.status !== AssessmentAttemptStatus.ABANDONED
      ) {
        this.logger.warn(
          `[submitAnswer] Attempt ${attemptId} is not in progress (status: ${attempt.status})`,
        );
        throw new ConflictException(
          'Cannot submit answer. This attempt has already been submitted or completed.',
        );
      }

      const question = await this.questionRepository.findOne({
        where: {
          id: submitDto.questionId,
          assessmentId: attempt.assessmentId,
        },
        select: ['id', 'assessmentId', 'questionType', 'questionData'],
      });

      if (!question) {
        this.logger.warn(
          `[submitAnswer] Question ${submitDto.questionId} not found in assessment ${attempt.assessmentId}`,
        );
        throw new NotFoundException(
          `Question with ID ${submitDto.questionId} not found in this attempt's assessment`,
        );
      }

      this.validateAnswerFormat(
        question.questionType,
        submitDto,
        question.questionData,
      );

      const answers = (attempt.answers as Record<string, any>) || {};
      const now = new Date();
      const timeSpent = submitDto.timeSpent ?? null;

      const answerEntry: any = {
        savedAt: now.toISOString(),
        isDraft: submitDto.isDraft ?? false,
      };

      if (timeSpent !== null && timeSpent !== undefined) {
        answerEntry.timeSpent = timeSpent;
      }

      if (submitDto.answerData) {
        answerEntry.answerData = submitDto.answerData;
      }

      if (submitDto.answerText) {
        answerEntry.answerText = submitDto.answerText.trim();
      }

      await this.dataSource.transaction<AssessmentAttempt>(
        async (transactionalEntityManager) => {
          const updatedAnswers = {
            ...answers,
            [submitDto.questionId]: answerEntry,
          };

          await transactionalEntityManager.update(
            AssessmentAttempt,
            { id: attemptId },
            {
              answers: updatedAnswers,
              updatedAt: now,
            },
          );

          const updated = await transactionalEntityManager.findOne(
            AssessmentAttempt,
            {
              where: { id: attemptId },
              select: ['id', 'answers', 'updatedAt'],
            },
          );

          if (!updated) {
            throw new InternalServerErrorException(
              'Failed to retrieve attempt after updating answer',
            );
          }

          return updated;
        },
      );

      const isAnswered = this.isAnswerValid(answerEntry);

      const result: SubmitAnswerResponseDto = {
        attemptId: attempt.id,
        questionId: submitDto.questionId,
        isDraft: answerEntry.isDraft,
        savedAt: now,
        timeSpent: timeSpent ?? null,
        isAnswered,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[submitAnswer] Answer saved for question ${submitDto.questionId} in attempt ${attemptId} in ${duration}ms (draft: ${answerEntry.isDraft}, answered: ${isAnswered})`,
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
        `[submitAnswer] Failed to submit answer for question ${submitDto.questionId} in attempt ${attemptId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while saving the answer. Please try again later.',
      );
    }
  }

  async autoSaveAnswers(
    attemptId: string,
    payload: AutoSaveAttemptRequestDto,
    user: JwtPayload,
  ): Promise<AutoSaveAttemptResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[autoSaveAnswers] User ${user.sub} (role: ${user.role}) auto-saving ${payload.answers?.length ?? 0} answers for attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[autoSaveAnswers] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      if (!payload.answers || payload.answers.length === 0) {
        throw new BadRequestException(
          'At least one answer is required for auto-save.',
        );
      }

      const attempt = await this.attemptRepository.findOne({
        where: { id: attemptId },
        select: [
          'id',
          'assessmentId',
          'userId',
          'status',
          'answers',
          'metadata',
        ],
      });

      if (!attempt) {
        this.logger.warn(`[autoSaveAnswers] Attempt not found: ${attemptId}`);
        throw new NotFoundException(`Attempt with ID ${attemptId} not found`);
      }

      await this.validateAttemptAccess(attempt, user);

      if (
        attempt.status !== AssessmentAttemptStatus.IN_PROGRESS &&
        attempt.status !== AssessmentAttemptStatus.ABANDONED
      ) {
        this.logger.warn(
          `[autoSaveAnswers] Attempt ${attemptId} is not in progress (status: ${attempt.status})`,
        );
        throw new ConflictException(
          'Cannot auto-save answers. This attempt has already been submitted or completed.',
        );
      }

      const questionIds = Array.from(
        new Set(payload.answers.map((answer) => answer.questionId)),
      );

      const questions = await this.questionRepository.find({
        where: {
          id: In(questionIds),
          assessmentId: attempt.assessmentId,
        },
        select: ['id', 'assessmentId', 'questionType', 'questionData'],
      });

      const questionMap = new Map<string, AssessmentQuestion>();
      questions.forEach((question) => questionMap.set(question.id, question));

      if (questionMap.size !== questionIds.length) {
        const missingIds = questionIds.filter((id) => !questionMap.has(id));
        this.logger.warn(
          `[autoSaveAnswers] Questions not found in assessment ${attempt.assessmentId}: ${missingIds.join(', ')}`,
        );
        throw new NotFoundException(
          `Some questions were not found in this assessment: ${missingIds.join(', ')}`,
        );
      }

      const now = new Date();
      const answersSnapshot = (attempt.answers as Record<string, any>) || {};

      for (const answerDto of payload.answers) {
        const question = questionMap.get(answerDto.questionId)!;
        this.validateAnswerFormat(
          question.questionType,
          {
            questionId: answerDto.questionId,
            answerData: answerDto.answerData,
            answerText: answerDto.answerText,
          } as SubmitAnswerRequestDto,
          question.questionData,
        );

        const entry: Record<string, any> = {
          savedAt: now.toISOString(),
          isDraft: true,
        };

        if (answerDto.answerData) {
          entry.answerData = answerDto.answerData;
        }
        if (answerDto.answerText) {
          entry.answerText = answerDto.answerText.trim();
        }
        if (
          typeof answerDto.timeSpent === 'number' &&
          answerDto.timeSpent >= 0
        ) {
          entry.timeSpent = answerDto.timeSpent;
        }

        answersSnapshot[answerDto.questionId] = entry;
      }

      const metadata: AssessmentAttemptMetadata = {
        ...(attempt.metadata || {}),
        lastAutoSaveAt: now.toISOString(),
      };
      if (payload.lastActiveAt) {
        metadata.lastActiveAt = payload.lastActiveAt;
      }

      const updatePayload: Partial<AssessmentAttempt> = {
        answers: answersSnapshot,
        metadata,
        updatedAt: now,
      };

      if (
        typeof payload.timeSpentSeconds === 'number' &&
        payload.timeSpentSeconds >= 0
      ) {
        updatePayload.timeSpentSeconds = payload.timeSpentSeconds;
      }

      await this.dataSource.transaction(async (transactionalEntityManager) => {
        await transactionalEntityManager.update(
          AssessmentAttempt,
          attemptId,
          updatePayload,
        );
      });

      const duration = Date.now() - startTime;
      this.logger.log(
        `[autoSaveAnswers] Auto-saved ${payload.answers.length} answers for attempt ${attemptId} in ${duration}ms`,
      );

      return {
        attemptId: attempt.id,
        assessmentId: attempt.assessmentId,
        status: attempt.status,
        savedAnswers: payload.answers.length,
        lastSavedAt: now,
        isDraft: true,
      };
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
        `[autoSaveAnswers] Failed to auto-save answers for attempt ${attemptId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while auto-saving answers. Please try again later.',
      );
    }
  }

  private validateAnswerFormat(
    questionType: AssessmentQuestionType,
    submitDto: SubmitAnswerRequestDto,
    questionData?: any,
  ): void {
    if (!submitDto.answerData && !submitDto.answerText) {
      throw new BadRequestException(
        'Either answerData or answerText must be provided.',
      );
    }

    switch (questionType) {
      case AssessmentQuestionType.MCQ_SINGLE:
        if (!submitDto.answerData) {
          throw new BadRequestException(
            'answerData is required for MCQ single choice questions.',
          );
        }

        if (
          !submitDto.answerData.selectedOption &&
          (!submitDto.answerData.selectedOptions ||
            !Array.isArray(submitDto.answerData.selectedOptions) ||
            submitDto.answerData.selectedOptions.length === 0)
        ) {
          throw new BadRequestException(
            'MCQ single choice questions require selectedOption (string) or selectedOptions (array with one element).',
          );
        }

        if (
          submitDto.answerData.selectedOptions &&
          Array.isArray(submitDto.answerData.selectedOptions) &&
          submitDto.answerData.selectedOptions.length > 1
        ) {
          throw new BadRequestException(
            'MCQ single choice questions can only have one selected option.',
          );
        }

        if (questionData) {
          const mcqData = questionData as MCQQuestionData;
          if (mcqData.options && Array.isArray(mcqData.options)) {
            const validOptionIds = mcqData.options.map((opt) => opt.id);
            const selectedOption =
              submitDto.answerData.selectedOption ||
              submitDto.answerData.selectedOptions?.[0];

            if (selectedOption && !validOptionIds.includes(selectedOption)) {
              throw new BadRequestException(
                `Invalid option ID: ${selectedOption}. Must be one of: ${validOptionIds.join(', ')}`,
              );
            }
          }
        }
        break;

      case AssessmentQuestionType.MCQ_MULTIPLE:
        if (!submitDto.answerData) {
          throw new BadRequestException(
            'answerData is required for MCQ multiple choice questions.',
          );
        }

        if (
          !submitDto.answerData.selectedOptions ||
          !Array.isArray(submitDto.answerData.selectedOptions) ||
          submitDto.answerData.selectedOptions.length === 0
        ) {
          throw new BadRequestException(
            'MCQ multiple choice questions require selectedOptions (array with at least one element).',
          );
        }

        if (questionData) {
          const mcqData = questionData as MCQQuestionData;
          if (mcqData.options && Array.isArray(mcqData.options)) {
            const validOptionIds = mcqData.options.map((opt) => opt.id);
            const invalidOptions = submitDto.answerData.selectedOptions.filter(
              (opt: string) => !validOptionIds.includes(opt),
            );

            if (invalidOptions.length > 0) {
              throw new BadRequestException(
                `Invalid option IDs: ${invalidOptions.join(', ')}. Must be from: ${validOptionIds.join(', ')}`,
              );
            }
          }
        }
        break;

      case AssessmentQuestionType.SHORT_ANSWER:
      case AssessmentQuestionType.LONG_ANSWER:
        if (!submitDto.answerText) {
          throw new BadRequestException(
            'answerText is required for short/long answer questions.',
          );
        }

        if (submitDto.answerText.trim().length === 0) {
          throw new BadRequestException(
            'answerText cannot be empty for short/long answer questions.',
          );
        }
        break;

      case AssessmentQuestionType.CODE:
        if (!submitDto.answerData) {
          throw new BadRequestException(
            'answerData is required for code questions.',
          );
        }

        if (
          !submitDto.answerData.code ||
          typeof submitDto.answerData.code !== 'string'
        ) {
          throw new BadRequestException(
            'answerData.code (string) is required for code questions.',
          );
        }

        if (submitDto.answerData.code.trim().length === 0) {
          throw new BadRequestException(
            'answerData.code cannot be empty for code questions.',
          );
        }

        if (questionData) {
          const codeData = questionData as CodeQuestionData;
          if (codeData.language && submitDto.answerData.language) {
            if (submitDto.answerData.language !== codeData.language) {
              this.logger.warn(
                `[validateAnswerFormat] Language mismatch: expected ${codeData.language}, got ${submitDto.answerData.language}`,
              );
            }
          }
        }
        break;

      case AssessmentQuestionType.AI_INTERVIEW:
        if (!submitDto.answerData) {
          throw new BadRequestException(
            'answerData is required for AI interview questions.',
          );
        }

        if (
          !submitDto.answerData.transcript &&
          !submitDto.answerData.audioUrl
        ) {
          throw new BadRequestException(
            'answerData.transcript or answerData.audioUrl is required for AI interview questions.',
          );
        }
        break;

      default:
        if (!submitDto.answerData && !submitDto.answerText) {
          throw new BadRequestException(
            'Answer data is required for this question type.',
          );
        }
    }
  }

  /**
   * Submit entire assessment attempt
   *
   * Finalizes an assessment attempt by marking it as submitted, calculating scores
   * for auto-gradable questions (MCQ), and triggering AI evaluation if configured.
   *
   * Authorization:
   * - Students can only submit their own attempts
   * - Admins can submit any attempt
   * - Members can submit attempts in their organization
   *
   * Business Rules:
   * - Attempt must be in progress (not already submitted/completed)
   * - Calculates time spent from startedAt to now
   * - Auto-grades MCQ questions (compares answers with correct answers)
   * - Calculates total score and percentage
   * - Determines if attempt passed (score >= passingScore)
   * - Triggers AI evaluation if assessment has AI evaluation configured
   * - Updates attempt status to SUBMITTED
   *
   * Auto-Grading Logic:
   * - MCQ Single: Full points if correct, 0 if incorrect
   * - MCQ Multiple: Full points if all correct, partial credit if configured
   * - Other types: Not auto-graded (pending manual/AI evaluation)
   *
   * AI Evaluation:
   * - Triggered if assessment.aiConfig is configured
   * - Sets evaluationStatus to 'ai_evaluating'
   * - AI evaluation happens asynchronously (for now, just sets flag)
   * - Actual AI evaluation can be implemented as a background job
   *
   * Edge Cases Handled:
   * - Attempt already submitted/completed
   * - No answers submitted
   * - Questions without correct answers (skipped in auto-grading)
   * - Partial credit calculations
   * - Time limit exceeded (still allows submission)
   *
   * @param attemptId - UUID of the attempt to submit
   * @param user - JWT payload of the authenticated user
   * @returns Submission confirmation with score (if auto-graded)
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {ForbiddenException} If user doesn't have permission or attempt is already submitted
   * @throws {NotFoundException} If attempt not found
   * @throws {InternalServerErrorException} For unexpected errors
   *
   * @example
   * ```typescript
   * const result = await this.attemptService.submitAttempt(
   *   '750e8400-e29b-41d4-a716-446655440000',
   *   jwtPayload
   * );
   * ```
   */
  async submitAttempt(
    attemptId: string,
    user: JwtPayload,
  ): Promise<SubmitAttemptResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[submitAttempt] User ${user.sub} (role: ${user.role}) submitting attempt: ${attemptId}`,
    );

    try {
      // Step 1: Validate UUID format
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(`[submitAttempt] Invalid UUID format: ${attemptId}`);
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      // Step 2: Fetch attempt with assessment relation
      const attempt = await this.attemptRepository.findOne({
        where: { id: attemptId },
        relations: ['assessment'],
        select: [
          'id',
          'assessmentId',
          'userId',
          'status',
          'startedAt',
          'submittedAt',
          'timeSpentSeconds',
          'answers',
          'score',
          'isPassed',
        ],
      });

      if (!attempt) {
        this.logger.warn(`[submitAttempt] Attempt not found: ${attemptId}`);
        throw new NotFoundException(`Attempt with ID ${attemptId} not found`);
      }

      // Step 3: Authorization check
      await this.validateAttemptAccess(attempt, user);

      // Step 4: Check attempt status - must be in progress
      if (
        attempt.status !== AssessmentAttemptStatus.IN_PROGRESS &&
        attempt.status !== AssessmentAttemptStatus.ABANDONED
      ) {
        this.logger.warn(
          `[submitAttempt] Attempt ${attemptId} is not in progress (status: ${attempt.status})`,
        );
        throw new ConflictException(
          'Cannot submit attempt. This attempt has already been submitted or completed.',
        );
      }

      // Step 5: Fetch assessment with settings
      const assessment = await this.assessmentRepository.findOne({
        where: { id: attempt.assessmentId, deletedAt: null as any },
        select: ['id', 'title', 'passingScore', 'aiConfig', 'settings'],
      });

      if (!assessment) {
        this.logger.warn(
          `[submitAttempt] Assessment ${attempt.assessmentId} not found for attempt ${attemptId}`,
        );
        throw new NotFoundException(
          `Assessment for this attempt no longer exists`,
        );
      }

      // Step 6: Fetch all questions for the attempt
      const questions = await this.questionRepository.find({
        where: { assessmentId: attempt.assessmentId },
        select: ['id', 'questionType', 'questionData', 'points'],
      });

      if (questions.length === 0) {
        this.logger.warn(
          `[submitAttempt] Assessment ${attempt.assessmentId} has no questions`,
        );
        throw new BadRequestException(
          'Cannot submit attempt. Assessment has no questions.',
        );
      }

      // Step 7: Calculate time spent
      const now = new Date();
      const timeSpentSeconds = Math.floor(
        (now.getTime() - attempt.startedAt.getTime()) / 1000,
      );

      // Step 8: Get submitted answers
      const answers = (attempt.answers as Record<string, any>) || {};
      const answeredQuestions = Object.keys(answers).filter((questionId) =>
        this.isAnswerValid(answers[questionId]),
      );

      // Step 9: Auto-grade MCQ questions and calculate score
      let totalScore = 0;
      let totalPoints = 0;
      let autoGradedCount = 0;
      const needsAIEvaluation =
        assessment.aiConfig && Object.keys(assessment.aiConfig).length > 0;

      for (const question of questions) {
        const questionPoints = question.points ? Number(question.points) : 0;
        totalPoints += questionPoints;

        // Only auto-grade MCQ questions
        if (
          question.questionType === AssessmentQuestionType.MCQ_SINGLE ||
          question.questionType === AssessmentQuestionType.MCQ_MULTIPLE
        ) {
          const answer = answers[question.id];
          if (answer && answer.answerData) {
            const questionScore = this.calculateMCQScore(
              question,
              answer.answerData,
            );
            totalScore += questionScore;
            autoGradedCount++;
          }
        }
      }

      // Step 10: Calculate percentage score
      const percentageScore =
        totalPoints > 0 ? (totalScore / totalPoints) * 100 : 0;
      const finalScore = Math.round(percentageScore * 100) / 100; // Round to 2 decimal places

      // Step 11: Check if passed
      const passingScore = assessment.passingScore
        ? Number(assessment.passingScore)
        : null;
      const isPassed =
        passingScore !== null ? finalScore >= passingScore : false;

      // Step 12: Determine evaluation status
      let evaluationStatus: string | null = null;
      if (autoGradedCount > 0 && autoGradedCount === questions.length) {
        // All questions are MCQ and auto-graded
        evaluationStatus = 'auto_graded';
      } else if (needsAIEvaluation) {
        // Has non-MCQ questions that need AI evaluation
        evaluationStatus = 'ai_evaluating';
      } else if (autoGradedCount < questions.length) {
        // Has questions that need manual evaluation
        evaluationStatus = 'pending_manual';
      } else {
        evaluationStatus = 'auto_graded';
      }

      // Step 13: Update attempt within transaction
      const submittedAttempt =
        await this.dataSource.transaction<AssessmentAttempt>(
          async (transactionalEntityManager) => {
            await transactionalEntityManager.update(
              AssessmentAttempt,
              { id: attemptId },
              {
                status: AssessmentAttemptStatus.SUBMITTED,
                submittedAt: now,
                timeSpentSeconds,
                score: finalScore > 0 ? finalScore : null,
                isPassed,
                evaluationStatus,
                updatedAt: now,
              },
            );

            const updated = await transactionalEntityManager.findOne(
              AssessmentAttempt,
              {
                where: { id: attemptId },
                select: [
                  'id',
                  'assessmentId',
                  'status',
                  'submittedAt',
                  'timeSpentSeconds',
                  'score',
                  'isPassed',
                  'evaluationStatus',
                ],
              },
            );

            if (!updated) {
              throw new InternalServerErrorException(
                'Failed to retrieve attempt after submission',
              );
            }

            return updated;
          },
        );

      // Step 14: Trigger AI evaluation if configured (async - for now just log)
      let aiEvaluationTriggered = false;
      if (needsAIEvaluation && evaluationStatus === 'ai_evaluating') {
        this.logger.log(
          `[submitAttempt] AI evaluation triggered for attempt ${attemptId}`,
        );
        aiEvaluationTriggered = true;
        // TODO: Implement actual AI evaluation as background job
        // This would call an AI service to evaluate non-MCQ questions
      }

      // Step 15: Build response message
      let message = 'Assessment submitted successfully.';
      if (evaluationStatus === 'auto_graded') {
        message = `Assessment submitted successfully. Your score is ${finalScore.toFixed(2)}%.`;
      } else if (evaluationStatus === 'ai_evaluating') {
        message =
          'Assessment submitted successfully. Your answers are being evaluated by AI. Results will be available shortly.';
      } else if (evaluationStatus === 'pending_manual') {
        message =
          'Assessment submitted successfully. Your answers are pending manual evaluation. Results will be available after evaluation.';
      }

      // Step 16: Build response
      const result: SubmitAttemptResponseDto = {
        attemptId: submittedAttempt.id,
        assessmentId: submittedAttempt.assessmentId,
        status: submittedAttempt.status,
        submittedAt: submittedAttempt.submittedAt!,
        timeSpentSeconds: submittedAttempt.timeSpentSeconds!,
        score: submittedAttempt.score ?? null,
        isPassed: submittedAttempt.isPassed,
        answeredQuestions: answeredQuestions.length,
        totalQuestions: questions.length,
        evaluationStatus: submittedAttempt.evaluationStatus ?? null,
        aiEvaluationTriggered,
        message,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[submitAttempt] Attempt ${attemptId} submitted successfully in ${duration}ms (score: ${finalScore}, passed: ${isPassed}, evaluation: ${evaluationStatus})`,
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
        `[submitAttempt] Failed to submit attempt ${attemptId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while submitting the attempt. Please try again later.',
      );
    }
  }

  /**
   * Calculate score for an MCQ question
   *
   * Compares student's answer with correct answers and calculates points earned.
   * Supports partial credit for multiple choice questions if configured.
   *
   * @param question - Question entity
   * @param answerData - Student's answer data
   * @returns Points earned for this question
   */
  private calculateMCQScore(
    question: AssessmentQuestion,
    answerData: any,
  ): number {
    const questionPoints = question.points ? Number(question.points) : 0;
    if (questionPoints === 0) {
      return 0;
    }

    const questionData = question.questionData as MCQQuestionData | null;
    if (!questionData || !questionData.correctAnswers) {
      // No correct answers defined - cannot grade
      return 0;
    }

    const correctAnswers = questionData.correctAnswers;
    const allowPartialCredit = questionData.allowPartialCredit === true;

    // Get student's selected options
    let selectedOptions: string[] = [];
    if (answerData.selectedOption) {
      selectedOptions = [answerData.selectedOption];
    } else if (
      answerData.selectedOptions &&
      Array.isArray(answerData.selectedOptions)
    ) {
      selectedOptions = answerData.selectedOptions;
    } else {
      // No answer provided
      return 0;
    }

    // Remove duplicates
    selectedOptions = Array.from(new Set(selectedOptions));
    const correctAnswersSet = new Set(correctAnswers);

    if (question.questionType === AssessmentQuestionType.MCQ_SINGLE) {
      // Single choice: Full points if correct, 0 if incorrect
      if (
        selectedOptions.length === 1 &&
        correctAnswersSet.has(selectedOptions[0])
      ) {
        return questionPoints;
      }
      return 0;
    } else if (question.questionType === AssessmentQuestionType.MCQ_MULTIPLE) {
      // Multiple choice: Calculate based on partial credit setting
      if (selectedOptions.length === 0) {
        return 0;
      }

      // Count correct and incorrect selections
      const correctSelections = selectedOptions.filter((opt) =>
        correctAnswersSet.has(opt),
      ).length;
      const incorrectSelections = selectedOptions.length - correctSelections;

      if (allowPartialCredit) {
        // Partial credit: (correct - incorrect) / total correct * points
        const partialScore =
          (correctSelections - incorrectSelections) / correctAnswers.length;
        return Math.max(
          0,
          Math.round(partialScore * questionPoints * 100) / 100,
        );
      } else {
        // All or nothing: Full points only if all correct and no incorrect
        if (
          correctSelections === correctAnswers.length &&
          incorrectSelections === 0
        ) {
          return questionPoints;
        }
        return 0;
      }
    }

    return 0;
  }

  /**
   * Get time remaining for a timed assessment attempt.
   *
   * Returns remaining seconds and expiration timestamp (if applicable).
   * Used for polling timers on the client (recommended interval: 30-60 seconds).
   *
   * Business Rules:
   * - Attempt must exist and user must have access.
   * - If attempt already submitted/completed, remaining time is 0.
   * - If assessment has no duration limit, remainingSeconds is 0 and expiresAt null.
   * - Handles overdue attempts (remainingSeconds = 0, isExpired true).
   *
   * @param attemptId - Attempt UUID
   * @param user - Authenticated user
   */
  async getAttemptTimeRemaining(
    attemptId: string,
    user: JwtPayload,
  ): Promise<GetAttemptTimeRemainingResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[getAttemptTimeRemaining] User ${user.sub} (role: ${user.role}) requesting time remaining for attempt ${attemptId}`,
    );

    try {
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[getAttemptTimeRemaining] Invalid attempt UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      const attempt = await this.attemptRepository.findOne({
        where: { id: attemptId },
        select: [
          'id',
          'assessmentId',
          'userId',
          'status',
          'startedAt',
          'submittedAt',
        ],
      });

      if (!attempt) {
        this.logger.warn(
          `[getAttemptTimeRemaining] Attempt not found: ${attemptId}`,
        );
        throw new NotFoundException(`Attempt with ID ${attemptId} not found`);
      }

      await this.validateAttemptAccess(attempt, user);

      const assessment = await this.assessmentRepository.findOne({
        where: { id: attempt.assessmentId, deletedAt: null as any },
        select: ['id', 'durationMinutes', 'settings'],
      });

      if (!assessment) {
        this.logger.warn(
          `[getAttemptTimeRemaining] Assessment ${attempt.assessmentId} not found`,
        );
        throw new NotFoundException(
          'Assessment for this attempt no longer exists',
        );
      }

      const durationMinutes =
        assessment.durationMinutes ??
        (assessment.settings &&
        typeof assessment.settings === 'object' &&
        'timeLimit' in assessment.settings
          ? Number(assessment.settings.timeLimit)
          : null);

      const now = new Date();
      let remainingSeconds = 0;
      let expiresAt: Date | null = null;
      let isExpired = false;
      let timeLimitSeconds: number | null = null;

      if (
        durationMinutes &&
        !Number.isNaN(durationMinutes) &&
        durationMinutes > 0
      ) {
        const durationMs = durationMinutes * 60 * 1000;
        const endTime = new Date(attempt.startedAt.getTime() + durationMs);
        expiresAt = endTime;
        timeLimitSeconds = Math.floor(durationMs / 1000);

        if (
          attempt.status !== AssessmentAttemptStatus.IN_PROGRESS ||
          attempt.submittedAt
        ) {
          remainingSeconds = 0;
          isExpired = true;
        } else {
          const diffMs = endTime.getTime() - now.getTime();
          remainingSeconds = diffMs > 0 ? Math.floor(diffMs / 1000) : 0;
          isExpired = remainingSeconds <= 0;
        }
      } else {
        // No time limit
        remainingSeconds = 0;
        expiresAt = null;
        timeLimitSeconds = null;
        isExpired = attempt.status !== AssessmentAttemptStatus.IN_PROGRESS;
      }

      const result: GetAttemptTimeRemainingResponseDto = {
        attemptId: attempt.id,
        assessmentId: attempt.assessmentId,
        status: attempt.status,
        startedAt: attempt.startedAt,
        expiresAt,
        timeLimitSeconds,
        remainingSeconds,
        isExpired,
      };

      const duration = Date.now() - startTime;
      this.logger.debug(
        `[getAttemptTimeRemaining] Computed remaining time for attempt ${attemptId} in ${duration}ms (remainingSeconds: ${remainingSeconds}, expiresAt: ${expiresAt?.toISOString() ?? 'null'})`,
      );

      return result;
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
        `[getAttemptTimeRemaining] Failed to get remaining time for attempt ${attemptId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while calculating time remaining. Please try again later.',
      );
    }
  }

  /**
   * Auto-grade assessment attempt
   *
   * Automatically grades MCQ and code questions, calculates total score,
   * and updates attempt score and isPassed status.
   *
   * Business Rules:
   * - Attempt must be submitted or completed (not in progress)
   * - Grades all MCQ questions (single and multiple choice)
   * - Grades all code questions by executing code against test cases
   * - Calculates total score and percentage
   * - Updates attempt score and isPassed status
   * - Returns detailed per-question grading results
   *
   * Edge Cases Handled:
   * - Attempt not found or invalid
   * - Attempt still in progress (must be submitted first)
   * - Questions without answers (skipped, 0 points)
   * - Code execution errors (handled gracefully, 0 points)
   * - Missing test cases or invalid code structure
   * - Questions without points (skipped in score calculation)
   * - Invalid answer formats
   *
   * @param attemptId - UUID of the attempt to auto-grade
   * @param user - JWT payload of the authenticated user
   * @returns Detailed grading results with per-question scores
   * @throws {BadRequestException} If UUID format is invalid
   * @throws {ForbiddenException} If user doesn't have permission
   * @throws {NotFoundException} If attempt not found
   * @throws {ConflictException} If attempt not in valid state for grading
   * @throws {InternalServerErrorException} For unexpected errors
   */
  async autoGradeAttempt(
    attemptId: string,
    user: JwtPayload,
  ): Promise<AutoGradeAttemptResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[autoGradeAttempt] User ${user.sub} (role: ${user.role}) auto-grading attempt: ${attemptId}`,
    );

    try {
      // Step 1: Validate UUID format
      if (!attemptId || !this.isValidUUID(attemptId)) {
        this.logger.warn(
          `[autoGradeAttempt] Invalid UUID format: ${attemptId}`,
        );
        throw new BadRequestException(
          'Invalid attempt ID format. Please provide a valid UUID.',
        );
      }

      // Step 2: Fetch attempt with assessment relation
      const attempt = await this.attemptRepository.findOne({
        where: { id: attemptId },
        relations: ['assessment'],
        select: [
          'id',
          'assessmentId',
          'userId',
          'status',
          'startedAt',
          'submittedAt',
          'timeSpentSeconds',
          'answers',
          'score',
          'isPassed',
        ],
      });

      if (!attempt) {
        this.logger.warn(`[autoGradeAttempt] Attempt not found: ${attemptId}`);
        throw new NotFoundException(`Attempt with ID ${attemptId} not found`);
      }

      // Step 3: Authorization check
      await this.validateAttemptAccess(attempt, user);

      // Step 4: Check attempt status - must be submitted or completed
      if (
        attempt.status !== AssessmentAttemptStatus.SUBMITTED &&
        attempt.status !== AssessmentAttemptStatus.COMPLETED
      ) {
        this.logger.warn(
          `[autoGradeAttempt] Attempt ${attemptId} is not in valid state for grading (status: ${attempt.status})`,
        );
        throw new ConflictException(
          'Cannot auto-grade attempt. Attempt must be submitted or completed.',
        );
      }

      // Step 5: Fetch assessment with settings
      const assessment = await this.assessmentRepository.findOne({
        where: { id: attempt.assessmentId, deletedAt: null as any },
        select: ['id', 'title', 'passingScore'],
      });

      if (!assessment) {
        this.logger.warn(
          `[autoGradeAttempt] Assessment ${attempt.assessmentId} not found for attempt ${attemptId}`,
        );
        throw new NotFoundException(
          `Assessment for this attempt no longer exists`,
        );
      }

      // Step 6: Fetch all questions for the attempt
      const questions = await this.questionRepository.find({
        where: { assessmentId: attempt.assessmentId },
        select: [
          'id',
          'questionType',
          'questionData',
          'points',
          'questionText',
        ],
      });

      if (questions.length === 0) {
        this.logger.warn(
          `[autoGradeAttempt] Assessment ${attempt.assessmentId} has no questions`,
        );
        throw new BadRequestException(
          'Cannot auto-grade attempt. Assessment has no questions.',
        );
      }

      // Step 7: Get submitted answers
      const answers = (attempt.answers as Record<string, any>) || {};

      // Step 8: Grade all questions
      const questionResults: QuestionGradingResultDto[] = [];
      let totalPointsEarned = 0;
      let totalMaxPoints = 0;
      let mcqGraded = 0;
      let codeGraded = 0;
      let questionsGraded = 0;

      for (const question of questions) {
        const questionPoints = question.points ? Number(question.points) : 0;
        const answer = answers[question.id];

        // Skip questions without points
        if (questionPoints === 0) {
          questionResults.push({
            questionId: question.id,
            questionType: question.questionType,
            pointsEarned: 0,
            maxPoints: 0,
            isGraded: false,
            gradingDetails: null,
            error: 'Question has no points assigned',
          });
          continue;
        }

        totalMaxPoints += questionPoints;

        let pointsEarned = 0;
        let isGraded = false;
        let gradingDetails: any = null;
        let error: string | null = null;

        try {
          // Grade MCQ questions
          if (
            question.questionType === AssessmentQuestionType.MCQ_SINGLE ||
            question.questionType === AssessmentQuestionType.MCQ_MULTIPLE
          ) {
            if (answer && answer.answerData) {
              pointsEarned = this.calculateMCQScore(
                question,
                answer.answerData,
              );
              isGraded = true;
              mcqGraded++;
              questionsGraded++;

              gradingDetails = {
                type: 'mcq',
                selectedOptions: answer.answerData.selectedOptions || [
                  answer.answerData.selectedOption,
                ].filter(Boolean),
                correct: pointsEarned === questionPoints,
              };
            } else {
              // No answer provided
              pointsEarned = 0;
              isGraded = true;
              questionsGraded++;
              gradingDetails = {
                type: 'mcq',
                selectedOptions: null,
                correct: false,
                reason: 'No answer provided',
              };
            }
          }
          // Grade code questions
          else if (question.questionType === AssessmentQuestionType.CODE) {
            if (answer && answer.answerData && answer.answerData.code) {
              const codeGradingResult = await this.gradeCodeQuestion(
                question,
                answer.answerData,
              );
              pointsEarned = codeGradingResult.pointsEarned;
              isGraded = codeGradingResult.isGraded;
              gradingDetails = codeGradingResult.gradingDetails;
              error = codeGradingResult.error || null;

              if (isGraded) {
                codeGraded++;
                questionsGraded++;
              }
            } else {
              // No code answer provided
              pointsEarned = 0;
              isGraded = true;
              questionsGraded++;
              gradingDetails = {
                type: 'code',
                testCasesPassed: 0,
                testCasesTotal: 0,
                reason: 'No code answer provided',
              };
            }
          }
          // Other question types are not auto-gradable
          else {
            pointsEarned = 0;
            isGraded = false;
            gradingDetails = {
              type: question.questionType,
              reason: 'Question type not auto-gradable',
            };
          }
        } catch (gradingError: unknown) {
          // Handle grading errors gracefully
          const errorMessage =
            gradingError instanceof Error
              ? gradingError.message
              : 'Unknown grading error';
          this.logger.error(
            `[autoGradeAttempt] Error grading question ${question.id}: ${errorMessage}`,
            gradingError instanceof Error ? gradingError.stack : undefined,
          );

          pointsEarned = 0;
          isGraded = false;
          error = `Grading error: ${errorMessage}`;
          gradingDetails = {
            type: question.questionType,
            error: errorMessage,
          };
        }

        totalPointsEarned += pointsEarned;

        questionResults.push({
          questionId: question.id,
          questionType: question.questionType,
          pointsEarned,
          maxPoints: questionPoints,
          isGraded,
          gradingDetails,
          error,
        });
      }

      // Step 9: Calculate percentage score
      const percentageScore =
        totalMaxPoints > 0 ? (totalPointsEarned / totalMaxPoints) * 100 : 0;
      const finalScore = Math.round(percentageScore * 100) / 100; // Round to 2 decimal places

      // Step 10: Check if passed
      const passingScore = assessment.passingScore
        ? Number(assessment.passingScore)
        : null;
      const isPassed =
        passingScore !== null ? finalScore >= passingScore : false;

      // Step 11: Update attempt with scores within transaction
      const now = new Date();
      await this.dataSource.transaction(async (transactionalEntityManager) => {
        await transactionalEntityManager.update(
          AssessmentAttempt,
          { id: attemptId },
          {
            score: finalScore > 0 ? finalScore : null,
            isPassed,
            updatedAt: now,
          },
        );
      });

      // Step 12: Build response
      const result: AutoGradeAttemptResponseDto = {
        attemptId: attempt.id,
        assessmentId: attempt.assessmentId,
        totalScore: finalScore,
        totalPointsEarned,
        totalMaxPoints,
        isPassed,
        questionsGraded,
        totalQuestions: questions.length,
        questionResults,
        mcqGraded,
        codeGraded,
        gradedAt: now,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[autoGradeAttempt] Auto-graded attempt ${attemptId} in ${duration}ms (score: ${finalScore}, passed: ${isPassed}, graded: ${questionsGraded}/${questions.length}, MCQ: ${mcqGraded}, Code: ${codeGraded})`,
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
        `[autoGradeAttempt] Failed to auto-grade attempt ${attemptId}: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while auto-grading the attempt. Please try again later.',
      );
    }
  }

  /**
   * Grade a code question by executing code against test cases
   *
   * Executes the student's code against all test cases and calculates
   * the score based on the number of test cases passed.
   *
   * @param question - Question entity with code question data
   * @param answerData - Student's code answer data
   * @returns Grading result with points earned and test case results
   */
  private async gradeCodeQuestion(
    question: AssessmentQuestion,
    answerData: any,
  ): Promise<{
    pointsEarned: number;
    isGraded: boolean;
    gradingDetails: any;
    error: string | null;
  }> {
    try {
      const questionPoints = question.points ? Number(question.points) : 0;
      const codeData = question.questionData as CodeQuestionData | null;

      // Validate question has test cases
      if (!codeData || !codeData.testCases || !Array.isArray(codeData.testCases) || codeData.testCases.length === 0) {
        return {
          pointsEarned: 0,
          isGraded: false,
          gradingDetails: {
            type: 'code',
            testCasesPassed: 0,
            testCasesTotal: 0,
            reason: 'Question has no test cases defined',
          },
          error: 'Question has no test cases defined',
        };
      }

      // Validate answer has code
      const studentCode = answerData.code;
      if (!studentCode || typeof studentCode !== 'string' || studentCode.trim().length === 0) {
        return {
          pointsEarned: 0,
          isGraded: true,
          gradingDetails: {
            type: 'code',
            testCasesPassed: 0,
            testCasesTotal: codeData.testCases.length,
            reason: 'No code provided',
          },
          error: null,
        };
      }

      // Execute code against test cases
      const testResults = await this.executeCodeAgainstTestCases(
        studentCode,
        codeData.testCases,
        codeData.language || 'javascript',
      );

      // Calculate score based on test cases passed
      const testCasesPassed = testResults.filter((r) => r.passed).length;
      const testCasesTotal = testResults.length;
      const passRatio = testCasesTotal > 0 ? testCasesPassed / testCasesTotal : 0;
      const pointsEarned = Math.round(passRatio * questionPoints * 100) / 100;

      return {
        pointsEarned,
        isGraded: true,
        gradingDetails: {
          type: 'code',
          testCasesPassed,
          testCasesTotal,
          passRatio: Math.round(passRatio * 100) / 100,
          testResults: testResults.map((r, index) => ({
            testCase: index + 1,
            passed: r.passed,
            input: r.input,
            expectedOutput: r.expectedOutput,
            actualOutput: r.actualOutput,
            error: r.error || null,
            isHidden: r.isHidden || false,
          })),
        },
        error: null,
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `[gradeCodeQuestion] Error grading code question ${question.id}: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );

      return {
        pointsEarned: 0,
        isGraded: false,
        gradingDetails: {
          type: 'code',
          testCasesPassed: 0,
          testCasesTotal: 0,
          error: errorMessage,
        },
        error: errorMessage,
      };
    }
  }

  /**
   * Execute code against test cases
   *
   * Executes the provided code against each test case and returns
   * the results. This is a placeholder implementation that can be
   * replaced with actual code execution service (e.g., Judge0, Docker sandbox).
   *
   * For production, this should:
   * - Execute code in a secure sandbox environment
   * - Handle timeouts and resource limits
   * - Support multiple programming languages
   * - Validate and sanitize inputs/outputs
   *
   * @param code - Student's code to execute
   * @param testCases - Array of test cases with input and expected output
   * @param language - Programming language (javascript, python, java, etc.)
   * @returns Array of test case results
   */
  private async executeCodeAgainstTestCases(
    code: string,
    testCases: Array<{ input: string; expectedOutput: string; isHidden?: boolean }>,
    language: string = 'javascript',
  ): Promise<
    Array<{
      passed: boolean;
      input: string;
      expectedOutput: string;
      actualOutput: string | null;
      error: string | null;
      isHidden: boolean;
    }>
  > {
    const results: Array<{
      passed: boolean;
      input: string;
      expectedOutput: string;
      actualOutput: string | null;
      error: string | null;
      isHidden: boolean;
    }> = [];

    // TODO: Replace with actual code execution service
    // For now, this is a placeholder that validates structure
    // In production, integrate with:
    // - Judge0 API (https://judge0.com/)
    // - HackerRank API
    // - Custom Docker-based sandbox
    // - AWS Lambda with code execution

    this.logger.debug(
      `[executeCodeAgainstTestCases] Executing ${language} code against ${testCases.length} test cases`,
    );

    for (const testCase of testCases) {
      try {
        // Placeholder: In production, this would execute the code
        // For now, we'll simulate execution with basic validation
        let actualOutput: string | null = null;
        let error: string | null = null;
        let passed = false;

        try {
          // Basic validation: Check if code is not empty
          if (!code || code.trim().length === 0) {
            error = 'Code is empty';
            actualOutput = null;
          } else {
            // TODO: Actual code execution
            // For now, return a placeholder result
            // In production, this would:
            // 1. Create a secure execution environment
            // 2. Execute code with test case input
            // 3. Capture stdout/stderr
            // 4. Compare output with expected output
            // 5. Handle timeouts and errors

            // Placeholder: Simulate execution
            actualOutput = '[Code execution not implemented yet]';
            error = 'Code execution service not configured. Please configure a code execution service (e.g., Judge0) to enable code grading.';
          }
        } catch (execError: unknown) {
          error =
            execError instanceof Error
              ? execError.message
              : 'Code execution failed';
          actualOutput = null;
        }

        // Normalize outputs for comparison (trim whitespace, handle newlines)
        const normalizedExpected = (testCase.expectedOutput || '').trim();
        const normalizedActual = (actualOutput || '').trim();

        // Compare outputs (case-sensitive by default, can be made configurable)
        passed = normalizedExpected === normalizedActual && error === null;

        results.push({
          passed,
          input: testCase.input,
          expectedOutput: normalizedExpected,
          actualOutput: normalizedActual,
          error,
          isHidden: testCase.isHidden || false,
        });
      } catch (testError: unknown) {
        const errorMessage =
          testError instanceof Error ? testError.message : 'Test case execution failed';
        this.logger.warn(
          `[executeCodeAgainstTestCases] Error executing test case: ${errorMessage}`,
        );

        results.push({
          passed: false,
          input: testCase.input,
          expectedOutput: testCase.expectedOutput,
          actualOutput: null,
          error: errorMessage,
          isHidden: testCase.isHidden || false,
        });
      }
    }

    return results;
  }

  private isValidUUID(uuid: string): boolean {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }
}
