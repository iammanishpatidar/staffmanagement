import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  ArrayMinSize,
  ValidateNested,
  IsEnum,
  IsBoolean,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Supported programming languages for code execution
 */
export enum CodeLanguage {
  JAVASCRIPT = 'javascript',
  TYPESCRIPT = 'typescript',
  PYTHON = 'python',
  JAVA = 'java',
  CPP = 'cpp',
  C = 'c',
  CSHARP = 'csharp',
  PHP = 'php',
  RUBY = 'ruby',
  GO = 'go',
  RUST = 'rust',
  SWIFT = 'swift',
  KOTLIN = 'kotlin',
  SCALA = 'scala',
  R = 'r',
  SQL = 'sql',
}

/**
 * Test Case DTO
 *
 * Represents a single test case for code execution.
 */
export class TestCaseDto {
  @ApiProperty({
    description: 'Input for the test case',
    example: '5',
  })
  @IsString({ message: 'input must be a string' })
  @IsNotEmpty({ message: 'input is required' })
  input!: string;

  @ApiProperty({
    description: 'Expected output for the test case',
    example: '25',
  })
  @IsString({ message: 'expectedOutput must be a string' })
  @IsNotEmpty({ message: 'expectedOutput is required' })
  expectedOutput!: string;

  @ApiPropertyOptional({
    description: 'Whether this test case is hidden (for security)',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isHidden must be a boolean' })
  @Type(() => Boolean)
  isHidden?: boolean;
}

/**
 * Execute Code Request DTO
 *
 * Request payload for executing code against test cases.
 */
export class ExecuteCodeRequestDto {
  @ApiProperty({
    description: 'Source code to execute',
    example: 'function add(a, b) { return a + b; }',
    maxLength: 100000,
  })
  @IsString({ message: 'code must be a string' })
  @IsNotEmpty({ message: 'code is required' })
  @MinLength(1, { message: 'code must not be empty' })
  @MaxLength(100000, {
    message: 'code must not exceed 100000 characters',
  })
  code!: string;

  @ApiProperty({
    description: 'Programming language',
    enum: CodeLanguage,
    example: CodeLanguage.JAVASCRIPT,
    enumName: 'CodeLanguage',
  })
  @IsEnum(CodeLanguage, {
    message: 'language must be a valid programming language',
  })
  @IsNotEmpty({ message: 'language is required' })
  language!: CodeLanguage;

  @ApiProperty({
    description: 'Test cases to execute against',
    type: [TestCaseDto],
    minItems: 1,
  })
  @IsArray({ message: 'testCases must be an array' })
  @ArrayMinSize(1, { message: 'At least one test case is required' })
  @ValidateNested({ each: true })
  @Type(() => TestCaseDto)
  testCases!: TestCaseDto[];

  @ApiPropertyOptional({
    description: 'Timeout in seconds (default: 10)',
    example: 10,
    minimum: 1,
    maximum: 60,
    default: 10,
  })
  @IsOptional()
  timeout?: number;

  @ApiPropertyOptional({
    description: 'Additional execution context or configuration',
    type: Object,
    example: {
      memoryLimit: 256,
      cpuLimit: 1,
    },
  })
  @IsOptional()
  context?: Record<string, any>;
}

/**
 * Test Case Result DTO
 *
 * Result of executing a single test case.
 */
export class TestCaseResultDto {
  @ApiProperty({
    description: 'Test case number (1-based index)',
    example: 1,
    minimum: 1,
  })
  testCase!: number;

  @ApiProperty({
    description: 'Whether the test case passed',
    example: true,
  })
  passed!: boolean;

  @ApiProperty({
    description: 'Input used for this test case',
    example: '5',
  })
  input!: string;

  @ApiPropertyOptional({
    description: 'Expected output',
    example: '25',
    nullable: true,
  })
  expectedOutput?: string | null;

  @ApiPropertyOptional({
    description: 'Actual output from code execution',
    example: '25',
    nullable: true,
  })
  actualOutput?: string | null;

  @ApiPropertyOptional({
    description: 'Error message if execution failed',
    example: null,
    nullable: true,
  })
  error?: string | null;

  @ApiPropertyOptional({
    description: 'Execution time in milliseconds',
    example: 45,
    nullable: true,
  })
  executionTime?: number | null;

  @ApiPropertyOptional({
    description: 'Memory used in bytes',
    example: 1024,
    nullable: true,
  })
  memoryUsed?: number | null;

  @ApiPropertyOptional({
    description: 'Whether this test case was hidden',
    example: false,
  })
  isHidden?: boolean;
}

/**
 * Execute Code Response DTO
 *
 * Response containing execution results for all test cases.
 */
export class ExecuteCodeResponseDto {
  @ApiProperty({
    description: 'Whether all test cases passed',
    example: true,
  })
  allPassed!: boolean;

  @ApiProperty({
    description: 'Number of test cases passed',
    example: 3,
    minimum: 0,
  })
  passedCount!: number;

  @ApiProperty({
    description: 'Total number of test cases',
    example: 5,
    minimum: 0,
  })
  totalCount!: number;

  @ApiProperty({
    description: 'Pass ratio (0-1)',
    example: 0.6,
    minimum: 0,
    maximum: 1,
  })
  passRatio!: number;

  @ApiProperty({
    description: 'Results for each test case',
    type: [TestCaseResultDto],
  })
  testResults!: TestCaseResultDto[];

  @ApiPropertyOptional({
    description: 'Overall execution error (if any)',
    example: null,
    nullable: true,
  })
  error?: string | null;

  @ApiPropertyOptional({
    description: 'Total execution time in milliseconds',
    example: 250,
    nullable: true,
  })
  totalExecutionTime?: number | null;

  @ApiPropertyOptional({
    description: 'Total memory used in bytes',
    example: 5120,
    nullable: true,
  })
  totalMemoryUsed?: number | null;

  @ApiProperty({
    description: 'Language used for execution',
    enum: CodeLanguage,
    example: CodeLanguage.JAVASCRIPT,
  })
  language!: CodeLanguage;
}

