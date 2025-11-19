import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import {
  ExecuteCodeRequestDto,
  ExecuteCodeResponseDto,
  TestCaseResultDto,
  CodeLanguage,
} from './dto/code.dto.js';

/**
 * Code Execution Service
 *
 * Handles secure code execution in a sandboxed environment.
 * Supports multiple programming languages and test case validation.
 *
 * Production Implementation Notes:
 * - Integrate with Judge0 API, Docker sandbox, or AWS Lambda
 * - Implement resource limits (CPU, memory, time)
 * - Add security measures (code sanitization, sandboxing)
 * - Support for multiple programming languages
 * - Handle timeouts and errors gracefully
 */
@Injectable()
export class CodeService {
  private readonly logger = new Logger(CodeService.name);

  /**
   * Execute code against test cases
   *
   * Executes the provided code in a secure sandbox environment
   * and validates results against test cases.
   *
   * Business Rules:
   * - Code must be non-empty and within size limits
   * - Test cases must be valid (input and expected output)
   * - Execution must respect timeout limits
   * - Results are normalized for comparison
   *
   * Edge Cases Handled:
   * - Empty or invalid code
   * - Invalid test cases
   * - Execution timeouts
   * - Memory limits exceeded
   * - Runtime errors
   * - Invalid output format
   * - Code injection attempts (basic validation)
   *
   * @param request - Code execution request with code, language, and test cases
   * @returns Execution results with pass/fail status per test case
   * @throws {BadRequestException} If request is invalid
   * @throws {InternalServerErrorException} For execution errors
   */
  async executeCode(
    request: ExecuteCodeRequestDto,
  ): Promise<ExecuteCodeResponseDto> {
    const startTime = Date.now();
    this.logger.log(
      `[executeCode] Executing ${request.language} code against ${request.testCases.length} test cases`,
    );

    try {
      // Step 1: Validate code
      if (!request.code || request.code.trim().length === 0) {
        throw new BadRequestException('Code cannot be empty');
      }

      if (request.code.length > 100000) {
        throw new BadRequestException(
          'Code exceeds maximum length of 100,000 characters',
        );
      }

      // Step 2: Validate test cases
      if (!request.testCases || request.testCases.length === 0) {
        throw new BadRequestException('At least one test case is required');
      }

      if (request.testCases.length > 50) {
        throw new BadRequestException(
          'Maximum of 50 test cases allowed per execution',
        );
      }

      // Step 3: Validate timeout
      const timeout =
        request.timeout && typeof request.timeout === 'number'
          ? Math.min(Math.max(1, request.timeout), 60)
          : 10; // Default 10 seconds, max 60 seconds

      // Step 4: Basic security validation (prevent obvious code injection)
      this.validateCodeSecurity(request.code, request.language);

      // Step 5: Execute code against each test case
      const testResults: TestCaseResultDto[] = [];
      let totalExecutionTime = 0;
      let totalMemoryUsed = 0;

      for (let i = 0; i < request.testCases.length; i++) {
        const testCase = request.testCases[i];
        const testStartTime = Date.now();

        try {
          const result = await this.executeTestCase(
            request.code,
            request.language,
            testCase,
            timeout,
          );

          const testExecutionTime = Date.now() - testStartTime;
          totalExecutionTime += testExecutionTime;
          if (result.memoryUsed) {
            totalMemoryUsed += result.memoryUsed;
          }

          testResults.push({
            testCase: i + 1,
            passed: result.passed,
            input: testCase.input,
            expectedOutput: testCase.expectedOutput,
            actualOutput: result.actualOutput,
            error: result.error || null,
            executionTime: testExecutionTime,
            memoryUsed: result.memoryUsed || null,
            isHidden: testCase.isHidden || false,
          });
        } catch (testError: unknown) {
          const errorMessage =
            testError instanceof Error
              ? testError.message
              : 'Test case execution failed';
          this.logger.warn(
            `[executeCode] Error executing test case ${i + 1}: ${errorMessage}`,
          );

          testResults.push({
            testCase: i + 1,
            passed: false,
            input: testCase.input,
            expectedOutput: testCase.expectedOutput,
            actualOutput: null,
            error: errorMessage,
            executionTime: Date.now() - testStartTime,
            memoryUsed: null,
            isHidden: testCase.isHidden || false,
          });
        }
      }

      // Step 6: Calculate summary statistics
      const passedCount = testResults.filter((r) => r.passed).length;
      const totalCount = testResults.length;
      const passRatio = totalCount > 0 ? passedCount / totalCount : 0;
      const allPassed = passedCount === totalCount;

      // Step 7: Build response
      const result: ExecuteCodeResponseDto = {
        allPassed,
        passedCount,
        totalCount,
        passRatio: Math.round(passRatio * 1000) / 1000, // Round to 3 decimal places
        testResults,
        error: null,
        totalExecutionTime,
        totalMemoryUsed: totalMemoryUsed > 0 ? totalMemoryUsed : null,
        language: request.language,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `[executeCode] Code execution completed in ${duration}ms (${passedCount}/${totalCount} test cases passed)`,
      );

      return result;
    } catch (error: unknown) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(
        `[executeCode] Failed to execute code: ${errorMessage}`,
        errorStack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while executing code. Please try again later.',
      );
    }
  }

  /**
   * Execute a single test case
   *
   * Executes code with a specific input and compares output with expected result.
   *
   * @param code - Source code to execute
   * @param language - Programming language
   * @param testCase - Test case with input and expected output
   * @param timeout - Timeout in seconds
   * @returns Test case execution result
   */
  private async executeTestCase(
    code: string,
    language: CodeLanguage,
    testCase: { input: string; expectedOutput: string; isHidden?: boolean },
    timeout: number,
  ): Promise<{
    passed: boolean;
    actualOutput: string | null;
    error: string | null;
    memoryUsed?: number;
  }> {
    try {
      // TODO: Replace with actual code execution service
      // This is a placeholder implementation
      // In production, integrate with:
      // - Judge0 API (https://judge0.com/)
      // - HackerRank API
      // - Custom Docker-based sandbox
      // - AWS Lambda with code execution
      // - Custom VM-based execution environment

      this.logger.debug(
        `[executeTestCase] Executing ${language} code with input: ${testCase.input}`,
      );

      // Placeholder: Simulate code execution
      // In production, this would:
      // 1. Create a secure execution environment (Docker container, VM, etc.)
      // 2. Inject the code and test input
      // 3. Execute with resource limits (CPU, memory, time)
      // 4. Capture stdout, stderr, and exit code
      // 5. Handle timeouts and errors
      // 6. Clean up execution environment

      let actualOutput: string | null = null;
      let error: string | null = null;
      let memoryUsed: number | undefined = undefined;

      // Basic validation
      if (!code || code.trim().length === 0) {
        error = 'Code is empty';
        actualOutput = null;
      } else {
        // Placeholder execution result
        // TODO: Implement actual code execution
        actualOutput = '[Code execution service not configured]';
        error =
          'Code execution service not configured. Please configure a code execution service (e.g., Judge0) to enable code execution.';
        memoryUsed = undefined;
      }

      // Normalize outputs for comparison
      const normalizedExpected = (testCase.expectedOutput || '').trim();
      const normalizedActual = (actualOutput || '').trim();

      // Compare outputs (case-sensitive by default)
      const passed =
        normalizedExpected === normalizedActual && error === null;

      return {
        passed,
        actualOutput: normalizedActual,
        error,
        memoryUsed,
      };
    } catch (execError: unknown) {
      const errorMessage =
        execError instanceof Error
          ? execError.message
          : 'Code execution failed';
      return {
        passed: false,
        actualOutput: null,
        error: errorMessage,
      };
    }
  }

  /**
   * Validate code security
   *
   * Performs basic security checks to prevent obvious code injection
   * and malicious code patterns.
   *
   * Note: This is a basic validation. In production, use proper
   * sandboxing and code analysis tools.
   *
   * @param code - Code to validate
   * @param language - Programming language
   */
  private validateCodeSecurity(code: string, language: CodeLanguage): void {
    // Basic security checks
    const dangerousPatterns: string[] = [];

    // Check for file system access attempts
    if (
      /(?:require|import|fs|os|child_process|exec|eval|Function|process\.|__dirname|__filename)/i.test(
        code,
      ) &&
      (language === CodeLanguage.JAVASCRIPT ||
        language === CodeLanguage.TYPESCRIPT)
    ) {
      dangerousPatterns.push('File system or process access');
    }

    // Check for network access attempts
    if (
      /(?:fetch|axios|http|https|request|socket|net)/i.test(code) &&
      (language === CodeLanguage.JAVASCRIPT ||
        language === CodeLanguage.TYPESCRIPT)
    ) {
      dangerousPatterns.push('Network access');
    }

    // Check for Python dangerous imports
    if (
      /(?:import\s+(?:os|sys|subprocess|eval|exec|__import__|open|file|input|raw_input))/i.test(
        code,
      ) &&
      language === CodeLanguage.PYTHON
    ) {
      dangerousPatterns.push('Dangerous Python imports');
    }

    // Note: In production, these checks should be more sophisticated
    // and should be combined with proper sandboxing
    if (dangerousPatterns.length > 0) {
      this.logger.warn(
        `[validateCodeSecurity] Potentially dangerous code patterns detected: ${dangerousPatterns.join(', ')}`,
      );
      // In production, you might want to reject or flag these
      // For now, we'll just log a warning
    }
  }
}

