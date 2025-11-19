import {
  Controller,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Version,
  UsePipes,
  ValidationPipe,
  Logger,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiInternalServerErrorResponse,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@acme/database';
import { ResponseHandler } from '../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../common/dto/response.handler.js';
import { CodeService } from './code.service.js';
import {
  ExecuteCodeRequestDto,
  ExecuteCodeResponseDto,
} from './dto/code.dto.js';

@Controller('code')
@ApiTags('Code Execution')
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
export class CodeController {
  private readonly logger = new Logger(CodeController.name);

  constructor(private readonly codeService: CodeService) {}

  /**
   * Execute code against test cases
   *
   * Executes code in a secure sandbox environment and validates
   * results against provided test cases.
   */
  @Post('execute')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.MEMBER, UserRole.STUDENT)
  @Throttle({ default: { limit: 50, ttl: 60000 } })
  @ApiOperation({
    summary: 'Execute code against test cases',
    description: `
Executes code in a secure sandbox environment and validates results against test cases.

**Key Features:**
- Supports multiple programming languages (JavaScript, Python, Java, C++, etc.)
- Executes code in isolated sandbox environment
- Validates output against expected results
- Handles timeouts and resource limits
- Returns detailed per-test-case results

**Security:**
- Code execution in isolated sandbox
- Resource limits (CPU, memory, time)
- Input/output sanitization
- Basic security validation

**Supported Languages:**
- JavaScript, TypeScript
- Python
- Java, C, C++, C#
- PHP, Ruby, Go, Rust
- Swift, Kotlin, Scala
- R, SQL

**Use Cases:**
- Testing code before submission
- Real-time code validation
- Practice coding problems
- Code debugging assistance

**Edge Cases Handled:**
- Empty or invalid code
- Invalid test cases
- Execution timeouts
- Memory limits exceeded
- Runtime errors
- Invalid output format
    `,
  })
  @ApiBody({
    description: 'Code execution request',
    type: ExecuteCodeRequestDto,
    examples: {
      'JavaScript Example': {
        summary: 'JavaScript function execution',
        value: {
          code: 'function add(a, b) { return a + b; }',
          language: 'javascript',
          testCases: [
            { input: '2,3', expectedOutput: '5', isHidden: false },
            { input: '10,20', expectedOutput: '30', isHidden: false },
          ],
          timeout: 10,
        },
      },
      'Python Example': {
        summary: 'Python function execution',
        value: {
          code: 'def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)',
          language: 'python',
          testCases: [
            { input: '5', expectedOutput: '120', isHidden: false },
            { input: '0', expectedOutput: '1', isHidden: false },
          ],
          timeout: 10,
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Code executed successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        statusCode: { type: 'number', example: 200 },
        message: {
          type: 'string',
          example: 'Code executed successfully',
        },
        data: {
          type: 'object',
          properties: {
            allPassed: { type: 'boolean', example: true },
            passedCount: { type: 'number', example: 3, minimum: 0 },
            totalCount: { type: 'number', example: 5, minimum: 0 },
            passRatio: { type: 'number', example: 0.6, minimum: 0, maximum: 1 },
            testResults: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  testCase: { type: 'number', example: 1 },
                  passed: { type: 'boolean', example: true },
                  input: { type: 'string', example: '5' },
                  expectedOutput: { type: 'string', example: '25' },
                  actualOutput: { type: 'string', example: '25', nullable: true },
                  error: { type: 'string', nullable: true },
                  executionTime: { type: 'number', example: 45, nullable: true },
                  memoryUsed: { type: 'number', example: 1024, nullable: true },
                  isHidden: { type: 'boolean', example: false },
                },
              },
            },
            error: { type: 'string', nullable: true },
            totalExecutionTime: { type: 'number', example: 250, nullable: true },
            totalMemoryUsed: { type: 'number', example: 5120, nullable: true },
            language: { type: 'string', example: 'javascript' },
          },
        },
      },
    },
    example: {
      success: true,
      statusCode: 200,
      message: 'Code executed successfully',
      data: {
        allPassed: true,
        passedCount: 3,
        totalCount: 3,
        passRatio: 1.0,
        testResults: [
          {
            testCase: 1,
            passed: true,
            input: '2,3',
            expectedOutput: '5',
            actualOutput: '5',
            error: null,
            executionTime: 45,
            memoryUsed: 1024,
            isHidden: false,
          },
          {
            testCase: 2,
            passed: true,
            input: '10,20',
            expectedOutput: '30',
            actualOutput: '30',
            error: null,
            executionTime: 42,
            memoryUsed: 1024,
            isHidden: false,
          },
        ],
        error: null,
        totalExecutionTime: 87,
        totalMemoryUsed: 2048,
        language: 'javascript',
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Bad Request - Invalid request payload',
    schema: {
      examples: {
        'Empty code': {
          value: {
            success: false,
            statusCode: 400,
            message: 'Code cannot be empty',
          },
        },
        'No test cases': {
          value: {
            success: false,
            statusCode: 400,
            message: 'At least one test case is required',
          },
        },
        'Invalid language': {
          value: {
            success: false,
            statusCode: 400,
            message: 'language must be a valid programming language',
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
  @ApiInternalServerErrorResponse({
    description: 'Internal Server Error - Execution failed',
    schema: {
      example: {
        success: false,
        statusCode: 500,
        message:
          'An unexpected error occurred while executing code. Please try again later.',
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
  async executeCode(
    @Body() request: ExecuteCodeRequestDto,
  ): Promise<CustomApiResponse<ExecuteCodeResponseDto>> {
    const startTime = Date.now();
    this.logger.log(
      `[POST /execute] Executing ${request.language} code against ${request.testCases.length} test cases`,
    );

    try {
      const result = await this.codeService.executeCode(request);

      const duration = Date.now() - startTime;
      this.logger.log(
        `[POST /execute] Code execution completed in ${duration}ms (${result.passedCount}/${result.totalCount} test cases passed)`,
      );

      return ResponseHandler.success(result, {
        message: 'Code executed successfully',
        statusCode: HttpStatus.OK,
        metadata: {
          path: '/api/v1/code/execute',
          language: result.language,
          allPassed: result.allPassed,
          passedCount: result.passedCount,
          totalCount: result.totalCount,
          passRatio: result.passRatio,
          totalExecutionTime: result.totalExecutionTime,
          duration: `${duration}ms`,
        },
      });
    } catch (error: unknown) {
      if (error instanceof BadRequestException) {
        const duration = Date.now() - startTime;
        this.logger.warn(
          `[POST /execute] Bad request in ${duration}ms: ${error.message}`,
        );
        throw error;
      }

      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[POST /execute] Unexpected error executing code in ${duration}ms: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while executing code. Please try again later.',
      );
    }
  }
}

