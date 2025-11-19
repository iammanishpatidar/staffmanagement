# Assessment Question Create API Documentation

## Overview

The Assessment Question Create API endpoint provides ultra-professional, production-ready
functionality for creating assessment questions with comprehensive validation and support for
multiple question types. This endpoint implements Google-level standards with comprehensive
authorization checks, validation, and maintains data integrity through transactions.

**Endpoint**: `POST /api/v1/questions`

**Authentication**: JWT Bearer Token Required

**Authorization**: Admin and Member roles only

---

## Table of Contents

1. [Features](#features)
2. [Question Types](#question-types)
3. [Business Rules](#business-rules)
4. [API Specification](#api-specification)
5. [Request Format](#request-format)
6. [Response Format](#response-format)
7. [Error Handling](#error-handling)
8. [Examples](#examples)
9. [Validation Rules](#validation-rules)
10. [Testing](#testing)

---

## Features

### Core Capabilities

- ✅ **Multiple Question Types**: MCQ (single/multiple), Short/Long Answer, Code, AI Interview
- ✅ **Type-Specific Validation**: Validates question data based on question type
- ✅ **Role-Based Access Control**: Admin and Member roles with granular permissions
- ✅ **Comprehensive Validation**: All fields validated with descriptive error messages
- ✅ **Transaction Support**: Database operations wrapped in transactions
- ✅ **Cache Invalidation**: Automatic cache invalidation for affected assessments
- ✅ **Rate Limiting**: 30 requests per minute per user
- ✅ **Order Management**: Unique order validation within assessment
- ✅ **Skill Tags Normalization**: Automatic lowercase, deduplication
- ✅ **Detailed Logging**: Comprehensive logging for monitoring
- ✅ **Error Handling**: Production-ready error handling

### Security Features

- JWT authentication required
- Role-based authorization (Admin, Member only)
- Assessment ownership validation for members
- Protection against invalid data
- Rate limiting to prevent abuse
- Comprehensive input validation

---

## Question Types

### Supported Question Types

| Type                    | Enum Value     | Description                                   | Use Case                 |
| ----------------------- | -------------- | --------------------------------------------- | ------------------------ |
| **Single Choice MCQ**   | `mcq_single`   | Multiple choice with one correct answer       | Quick knowledge checks   |
| **Multiple Choice MCQ** | `mcq_multiple` | Multiple choice with multiple correct answers | Complex concept testing  |
| **Short Answer**        | `short_answer` | Short text response                           | Brief explanations       |
| **Long Answer**         | `long_answer`  | Long text response                            | Essays, detailed answers |
| **Code**                | `code`         | Coding problem with test cases                | Programming assessments  |
| **AI Interview**        | `ai_interview` | AI-evaluated interview question               | Behavioral interviews    |

### Question Type Details

#### 1. MCQ Single Choice (`mcq_single`)

**Description**: Multiple choice question with exactly one correct answer.

**Required `questionData` Structure**:

```json
{
  "options": [
    { "id": "opt-1", "text": "Option 1", "isCorrect": false },
    { "id": "opt-2", "text": "Option 2", "isCorrect": true }
  ],
  "correctAnswers": ["opt-2"],
  "explanation": "Optional explanation",
  "allowPartialCredit": false
}
```

**Validation Rules**:

- Must have 2-10 options
- Option IDs must be unique
- Exactly one correct answer
- All correct answers must reference valid option IDs

---

#### 2. MCQ Multiple Choice (`mcq_multiple`)

**Description**: Multiple choice question with one or more correct answers.

**Required `questionData` Structure**:

```json
{
  "options": [
    { "id": "opt-1", "text": "Option 1", "isCorrect": true },
    { "id": "opt-2", "text": "Option 2", "isCorrect": true },
    { "id": "opt-3", "text": "Option 3", "isCorrect": false }
  ],
  "correctAnswers": ["opt-1", "opt-2"],
  "explanation": "Optional explanation",
  "allowPartialCredit": true
}
```

**Validation Rules**:

- Must have 2-10 options
- Option IDs must be unique
- At least one correct answer
- Can have multiple correct answers
- All correct answers must reference valid option IDs

---

#### 3. Short Answer (`short_answer`)

**Description**: Free-text short answer question.

**Optional `questionData` Structure**:

```json
{
  "sampleAnswers": ["Sample answer 1", "Sample answer 2"],
  "maxLength": 500
}
```

**Validation Rules**:

- No required questionData
- Text-based evaluation

---

#### 4. Long Answer (`long_answer`)

**Description**: Free-text long answer question for essays or detailed responses.

**Optional `questionData` Structure**:

```json
{
  "sampleAnswers": ["Sample detailed answer"],
  "maxLength": 5000,
  "minLength": 100
}
```

**Validation Rules**:

- No required questionData
- Text-based evaluation

---

#### 5. Code Question (`code`)

**Description**: Coding problem with test cases for automatic evaluation.

**Optional `questionData` Structure**:

```json
{
  "language": "javascript",
  "starterCode": "function solve() {\n  // Your code here\n}",
  "testCases": [{ "input": "5", "expectedOutput": "25", "isHidden": false }],
  "solution": "function solve() { return x * x; }"
}
```

**Validation Rules**:

- Language is optional (default: javascript)
- Test cases are optional but recommended
- Maximum 50 test cases
- Starter code max 10,000 characters
- Solution is for reference only

---

#### 6. AI Interview (`ai_interview`)

**Description**: AI-evaluated interview question for behavioral assessment.

**Optional `questionData` Structure**:

```json
{
  "prompt": "Evaluate communication skills and problem-solving",
  "evaluationCriteria": ["clarity", "technical accuracy", "problem-solving"],
  "expectedDuration": 300
}
```

**Validation Rules**:

- Prompt max 5,000 characters
- Maximum 20 evaluation criteria
- Expected duration 30-3600 seconds

---

## Business Rules

### Authorization Rules

| Role        | Permission                                 | Restrictions                |
| ----------- | ------------------------------------------ | --------------------------- |
| **Admin**   | Can create questions for any assessment    | No restrictions             |
| **Member**  | Can create questions for their assessments | Must own the assessment     |
| **Student** | Cannot create questions                    | Blocked at controller level |

### Creation Rules

1. **Assessment Validation**: Assessment must exist and user must have access
2. **Question Type Matching**: questionData must match question type
3. **Order Uniqueness**: Order must be unique within assessment if provided
4. **Points Range**: 0-1000 points
5. **Time Limit Range**: 10-7200 seconds (2 hours)
6. **Skill Tags**: Maximum 20 tags, auto-normalized
7. **MCQ Options**: 2-10 options required
8. **Option ID Uniqueness**: Option IDs must be unique within question

---

## API Specification

### Endpoint

```
POST /api/v1/questions
```

### Headers

| Header          | Value                | Required | Description              |
| --------------- | -------------------- | -------- | ------------------------ |
| `Authorization` | `Bearer <JWT_TOKEN>` | ✅ Yes   | JWT authentication token |
| `Content-Type`  | `application/json`   | ✅ Yes   | Request body format      |

### Request Body Fields

| Field          | Type          | Required | Description            | Constraints                           |
| -------------- | ------------- | -------- | ---------------------- | ------------------------------------- |
| `assessmentId` | string (UUID) | ✅ Yes   | Assessment ID          | Must be valid UUID                    |
| `questionType` | enum          | ✅ Yes   | Type of question       | See [Question Types](#question-types) |
| `questionText` | string        | ✅ Yes   | Question prompt        | 1-10,000 characters                   |
| `questionData` | object        | ❌ No    | Type-specific data     | Structure depends on questionType     |
| `points`       | number        | ❌ No    | Points awarded         | 0-1000, max 2 decimals                |
| `difficulty`   | enum          | ❌ No    | Difficulty level       | easy, medium, hard (default: medium)  |
| `order`        | number        | ❌ No    | Position in assessment | 1-10,000, must be unique              |
| `timeLimit`    | number        | ❌ No    | Time limit in seconds  | 10-7200                               |
| `skillTags`    | array         | ❌ No    | Skill categorization   | Max 20 tags, 1-50 chars each          |
| `isRequired`   | boolean       | ❌ No    | Must be answered       | Default: false                        |
| `metadata`     | object        | ❌ No    | Additional metadata    | tags, source, version, aiGenerated    |

### Rate Limiting

- **Limit**: 30 requests per minute per user
- **Window**: 60 seconds (rolling window)
- **Scope**: Per authenticated user
- **Response**: 429 Too Many Requests when exceeded

---

## Request Format

### Basic MCQ Single Choice Request

```json
POST /api/v1/questions
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json

{
  "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
  "questionType": "mcq_single",
  "questionText": "Which keyword is used for block-scoped variables in JavaScript?",
  "questionData": {
    "options": [
      { "id": "opt-1", "text": "var", "isCorrect": false },
      { "id": "opt-2", "text": "let", "isCorrect": true },
      { "id": "opt-3", "text": "const", "isCorrect": false },
      { "id": "opt-4", "text": "function", "isCorrect": false }
    ],
    "correctAnswers": ["opt-2"],
    "explanation": "let is used for block-scoped variables that can be reassigned."
  },
  "points": 10,
  "difficulty": "easy",
  "order": 1,
  "timeLimit": 60,
  "skillTags": ["javascript", "variables", "scope"],
  "isRequired": true
}
```

### TypeScript/Axios Example

```typescript
import axios from 'axios';

interface CreateQuestionRequest {
  assessmentId: string;
  questionType: string;
  questionText: string;
  questionData?: any;
  points?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  order?: number;
  timeLimit?: number;
  skillTags?: string[];
  isRequired?: boolean;
  metadata?: any;
}

const createQuestion = async (data: CreateQuestionRequest) => {
  try {
    const response = await axios.post('https://api.example.com/api/v1/questions', data, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
      },
    });

    console.log('Question created:', response.data);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('Create failed:', error.response?.data);
      throw new Error(error.response?.data?.message || 'Failed to create question');
    }
    throw error;
  }
};
```

---

## Response Format

### Success Response (201 Created)

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Question created successfully",
  "data": {
    "id": "650e8400-e29b-41d4-a716-446655440000",
    "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
    "questionType": "mcq_single",
    "questionText": "Which keyword is used for block-scoped variables in JavaScript?",
    "questionData": {
      "options": [
        { "id": "opt-1", "text": "var", "isCorrect": false },
        { "id": "opt-2", "text": "let", "isCorrect": true },
        { "id": "opt-3", "text": "const", "isCorrect": false },
        { "id": "opt-4", "text": "function", "isCorrect": false }
      ],
      "correctAnswers": ["opt-2"],
      "explanation": "let is used for block-scoped variables that can be reassigned."
    },
    "points": 10,
    "difficulty": "easy",
    "order": 1,
    "timeLimit": 60,
    "skillTags": ["javascript", "variables", "scope"],
    "isRequired": true,
    "metadata": {},
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  },
  "metadata": {
    "timestamp": "2024-01-15T10:30:00.000Z",
    "path": "/api/v1/questions"
  }
}
```

### Response Fields

| Field                | Type           | Description                           |
| -------------------- | -------------- | ------------------------------------- |
| `success`            | boolean        | Indicates if operation was successful |
| `statusCode`         | number         | HTTP status code (201 for success)    |
| `message`            | string         | Human-readable success message        |
| `data.id`            | string (UUID)  | Created question unique identifier    |
| `data.assessmentId`  | string (UUID)  | Parent assessment ID                  |
| `data.questionType`  | enum           | Type of the question                  |
| `data.questionText`  | string         | Question prompt/text                  |
| `data.questionData`  | object         | Type-specific question data           |
| `data.points`        | number \| null | Points awarded for correct answer     |
| `data.difficulty`    | enum           | Difficulty level                      |
| `data.order`         | number \| null | Position in assessment                |
| `data.timeLimit`     | number \| null | Time limit in seconds                 |
| `data.skillTags`     | array \| null  | Normalized skill tags                 |
| `data.isRequired`    | boolean        | Whether answering is required         |
| `data.metadata`      | object \| null | Additional metadata                   |
| `data.createdAt`     | string         | ISO 8601 creation timestamp           |
| `data.updatedAt`     | string         | ISO 8601 last update timestamp        |
| `metadata.timestamp` | string         | ISO 8601 response timestamp           |
| `metadata.path`      | string         | API endpoint path                     |

---

## Error Handling

### Error Response Format

All errors follow a consistent format:

```json
{
  "success": false,
  "statusCode": <HTTP_STATUS_CODE>,
  "message": "<ERROR_MESSAGE>",
  "metadata": {
    "timestamp": "<ISO_8601_TIMESTAMP>",
    "path": "<API_PATH>"
  }
}
```

### Error Scenarios

#### 1. Invalid Assessment ID (400 Bad Request)

**Scenario**: Provided assessment ID is not a valid UUID

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid assessment ID format. Must be a valid UUID."
}
```

**Causes**:

- Malformed UUID string
- Non-UUID string provided

**Resolution**:

- Ensure ID is a valid UUID v4 format
- Example: `550e8400-e29b-41d4-a716-446655440000`

---

#### 2. Missing Required Field (400 Bad Request)

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Question text is required"
}
```

**Causes**:

- Missing required fields in request body
- Empty required fields

**Resolution**:

- Include all required fields: assessmentId, questionType, questionText

---

#### 3. Invalid Question Type (400 Bad Request)

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Question type must be one of: mcq_single, mcq_multiple, short_answer, long_answer, code, ai_interview"
}
```

**Resolution**:

- Use one of the valid question types

---

#### 4. MCQ Missing Options (400 Bad Request)

```json
{
  "success": false,
  "statusCode": 400,
  "message": "MCQ questions must have questionData with options"
}
```

**Causes**:

- MCQ question without questionData
- questionData without options array

**Resolution**:

- Include questionData.options array with 2-10 options

---

#### 5. MCQ Too Few Options (400 Bad Request)

```json
{
  "success": false,
  "statusCode": 400,
  "message": "MCQ questions must have at least 2 options"
}
```

**Resolution**:

- Include at least 2 options in the options array

---

#### 6. Invalid Correct Answers (400 Bad Request)

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid correct answers: opt-99. All correct answers must reference valid option IDs."
}
```

**Causes**:

- correctAnswers referencing non-existent option IDs

**Resolution**:

- Ensure all correctAnswers match valid option IDs

---

#### 7. Single Choice Multiple Answers (400 Bad Request)

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Single choice MCQ questions can only have one correct answer"
}
```

**Resolution**:

- For mcq_single, provide exactly one correct answer

---

#### 8. Unauthorized (401 Unauthorized)

```json
{
  "success": false,
  "statusCode": 401,
  "message": "Authentication token is required"
}
```

**Resolution**:

- Include valid JWT token in Authorization header

---

#### 9. Forbidden - Student Role (403 Forbidden)

```json
{
  "success": false,
  "statusCode": 403,
  "message": "Students are not allowed to create questions. Only administrators and members can create questions."
}
```

**Resolution**:

- Only admin and member roles can create questions

---

#### 10. Forbidden - Not Assessment Owner (403 Forbidden)

```json
{
  "success": false,
  "statusCode": 403,
  "message": "You do not have permission to add questions to this assessment. You can only add questions to assessments you created."
}
```

**Causes**:

- Member user trying to add questions to another member's assessment

**Resolution**:

- Members can only add questions to assessments they created
- Contact administrator or assessment owner

---

#### 11. Assessment Not Found (404 Not Found)

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Assessment with ID 550e8400-e29b-41d4-a716-446655440000 not found"
}
```

**Resolution**:

- Verify the assessment ID is correct
- Ensure assessment exists

---

#### 12. Order Conflict (409 Conflict)

```json
{
  "success": false,
  "statusCode": 409,
  "message": "Order 1 is already taken by another question in this assessment. Please use a different order or leave it empty for auto-ordering."
}
```

**Causes**:

- Order number already used by another question in same assessment

**Resolution**:

- Use a different order number
- Leave order empty for automatic ordering

---

#### 13. Rate Limit Exceeded (429 Too Many Requests)

```json
{
  "success": false,
  "statusCode": 429,
  "message": "Too many requests from your account. Please try again later."
}
```

**Causes**:

- More than 30 requests in 60 seconds

**Resolution**:

- Wait for rate limit window to reset
- Implement client-side rate limiting

---

## Examples

### Example 1: Create MCQ Single Choice Question

**Request**:

```bash
curl -X POST \
  'http://localhost:3000/api/v1/questions' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
    "questionType": "mcq_single",
    "questionText": "What is the output of console.log(typeof null)?",
    "questionData": {
      "options": [
        { "id": "opt-1", "text": "null", "isCorrect": false },
        { "id": "opt-2", "text": "object", "isCorrect": true },
        { "id": "opt-3", "text": "undefined", "isCorrect": false },
        { "id": "opt-4", "text": "number", "isCorrect": false }
      ],
      "correctAnswers": ["opt-2"],
      "explanation": "In JavaScript, typeof null returns 'object' due to a historical bug."
    },
    "points": 10,
    "difficulty": "medium",
    "order": 1
  }'
```

**Response** (201 Created):

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Question created successfully",
  "data": {
    "id": "650e8400-e29b-41d4-a716-446655440000",
    "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
    "questionType": "mcq_single",
    "questionText": "What is the output of console.log(typeof null)?",
    "questionData": {
      "options": [
        { "id": "opt-1", "text": "null", "isCorrect": false },
        { "id": "opt-2", "text": "object", "isCorrect": true },
        { "id": "opt-3", "text": "undefined", "isCorrect": false },
        { "id": "opt-4", "text": "number", "isCorrect": false }
      ],
      "correctAnswers": ["opt-2"],
      "explanation": "In JavaScript, typeof null returns 'object' due to a historical bug."
    },
    "points": 10,
    "difficulty": "medium",
    "order": 1,
    "timeLimit": null,
    "skillTags": null,
    "isRequired": false,
    "metadata": {},
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

---

### Example 2: Create MCQ Multiple Choice Question

**Request**:

```json
{
  "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
  "questionType": "mcq_multiple",
  "questionText": "Which of the following are JavaScript frameworks? (Select all that apply)",
  "questionData": {
    "options": [
      { "id": "opt-1", "text": "React", "isCorrect": true },
      { "id": "opt-2", "text": "Angular", "isCorrect": true },
      { "id": "opt-3", "text": "Python", "isCorrect": false },
      { "id": "opt-4", "text": "Vue.js", "isCorrect": true },
      { "id": "opt-5", "text": "Django", "isCorrect": false }
    ],
    "correctAnswers": ["opt-1", "opt-2", "opt-4"],
    "allowPartialCredit": true
  },
  "points": 15,
  "difficulty": "easy",
  "order": 2,
  "skillTags": ["javascript", "frameworks"]
}
```

---

### Example 3: Create Coding Question

**Request**:

```json
{
  "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
  "questionType": "code",
  "questionText": "Write a function to check if a string is a palindrome",
  "questionData": {
    "language": "javascript",
    "starterCode": "function isPalindrome(str) {\n  // Your code here\n}",
    "testCases": [
      { "input": "\"racecar\"", "expectedOutput": "true", "isHidden": false },
      { "input": "\"hello\"", "expectedOutput": "false", "isHidden": false },
      { "input": "\"A man a plan a canal Panama\"", "expectedOutput": "true", "isHidden": true }
    ],
    "solution": "function isPalindrome(str) {\n  const cleaned = str.toLowerCase().replace(/[^a-z0-9]/g, '');\n  return cleaned === cleaned.split('').reverse().join('');\n}"
  },
  "points": 25,
  "difficulty": "medium",
  "order": 3,
  "timeLimit": 600,
  "skillTags": ["javascript", "strings", "algorithms"],
  "isRequired": true
}
```

---

### Example 4: Create Short Answer Question

**Request**:

```json
{
  "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
  "questionType": "short_answer",
  "questionText": "What is the time complexity of binary search?",
  "points": 5,
  "difficulty": "easy",
  "order": 4,
  "timeLimit": 120,
  "skillTags": ["algorithms", "complexity", "data-structures"]
}
```

---

### Example 5: Create AI Interview Question

**Request**:

```json
{
  "assessmentId": "550e8400-e29b-41d4-a716-446655440000",
  "questionType": "ai_interview",
  "questionText": "Describe a challenging technical problem you solved and your approach to solving it",
  "questionData": {
    "prompt": "Evaluate the candidate on problem-solving approach, technical knowledge, communication clarity, and depth of understanding.",
    "evaluationCriteria": [
      "problem identification",
      "solution approach",
      "technical depth",
      "communication clarity",
      "learning mindset"
    ],
    "expectedDuration": 300
  },
  "points": 30,
  "difficulty": "hard",
  "order": 5,
  "timeLimit": 600,
  "metadata": {
    "tags": ["behavioral", "problem-solving"],
    "aiGenerated": false
  }
}
```

---

## Validation Rules

### Field-Level Validation

| Field          | Rules                                         |
| -------------- | --------------------------------------------- |
| `assessmentId` | Valid UUID v4, assessment must exist          |
| `questionType` | Must be valid enum value                      |
| `questionText` | 1-10,000 characters, trimmed                  |
| `points`       | 0-1000, max 2 decimals, nullable              |
| `difficulty`   | easy, medium, or hard                         |
| `order`        | 1-10,000, unique within assessment, nullable  |
| `timeLimit`    | 10-7200 seconds, nullable                     |
| `skillTags`    | Max 20 tags, 1-50 chars each, auto-normalized |
| `isRequired`   | Boolean, default false                        |

### MCQ-Specific Validation

| Rule            | Description                         |
| --------------- | ----------------------------------- |
| Options Count   | 2-10 options required               |
| Option IDs      | Must be unique within question      |
| Correct Answers | Must reference valid option IDs     |
| Single Choice   | Only one correct answer allowed     |
| Multiple Choice | One or more correct answers allowed |

### Code Question Validation

| Rule         | Description                   |
| ------------ | ----------------------------- |
| Test Cases   | 0-50 test cases allowed       |
| Starter Code | Max 10,000 characters         |
| Solution     | Max 10,000 characters         |
| Language     | Optional string, max 50 chars |

### AI Interview Validation

| Rule                | Description                     |
| ------------------- | ------------------------------- |
| Prompt              | Max 5,000 characters            |
| Evaluation Criteria | Max 20 criteria, 200 chars each |
| Expected Duration   | 30-3600 seconds                 |

---

## Testing

### Manual Testing with cURL

#### Test 1: Create MCQ Question (Success)

```bash
curl -X POST \
  'http://localhost:3000/api/v1/questions' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "assessmentId": "VALID_ASSESSMENT_ID",
    "questionType": "mcq_single",
    "questionText": "What is 2+2?",
    "questionData": {
      "options": [
        { "id": "a", "text": "3" },
        { "id": "b", "text": "4", "isCorrect": true }
      ],
      "correctAnswers": ["b"]
    },
    "points": 5
  }'

# Expected: 201 Created
```

#### Test 2: Missing Options (Error)

```bash
curl -X POST \
  'http://localhost:3000/api/v1/questions' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "assessmentId": "VALID_ASSESSMENT_ID",
    "questionType": "mcq_single",
    "questionText": "What is 2+2?",
    "points": 5
  }'

# Expected: 400 Bad Request - MCQ questions must have questionData with options
```

#### Test 3: Order Conflict (Error)

```bash
# Create first question with order 1
curl -X POST 'http://localhost:3000/api/v1/questions' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"assessmentId": "ID", "questionType": "short_answer", "questionText": "Q1", "order": 1}'

# Try to create second question with same order
curl -X POST 'http://localhost:3000/api/v1/questions' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"assessmentId": "ID", "questionType": "short_answer", "questionText": "Q2", "order": 1}'

# Expected: 409 Conflict
```

---

## Best Practices

### For API Consumers

1. **Error Handling**: Always implement proper error handling for all status codes
2. **Validation**: Validate data client-side before making API calls
3. **Rate Limiting**: Respect rate limits and implement backoff strategies
4. **Question Data**: Ensure questionData matches question type
5. **Order Management**: Use auto-ordering (omit order field) unless specific order needed
6. **Skill Tags**: Use consistent naming for skill tags

### For Developers

1. **Type-Specific Validation**: Always validate questionData based on questionType
2. **Transactions**: Use transactions for data integrity
3. **Cache Invalidation**: Invalidate affected caches after creation
4. **Logging**: Log all creation operations with context
5. **Testing**: Test all question types thoroughly
6. **Documentation**: Keep API documentation up to date

---

## Related Endpoints

- **GET /api/v1/assessments** - List all assessments
- **GET /api/v1/assessments/:id** - Get single assessment
- **POST /api/v1/assessments** - Create new assessment
- **GET /api/v1/assessments/:id/questions** - Get all questions for assessment (future)
- **PATCH /api/v1/questions/:id** - Update question (future)
- **DELETE /api/v1/questions/:id** - Delete question (future)

---

## Support

For issues, questions, or feature requests:

- Create an issue in the repository
- Contact the development team
- Check the API documentation portal

---

## Changelog

### Version 1.0.0 (2024-01-15)

- ✨ Initial implementation of CREATE question endpoint
- ✅ Support for all question types
- ✅ Type-specific validation
- ✅ Comprehensive error handling
- ✅ Rate limiting
- ✅ Cache invalidation
- ✅ Full Swagger documentation
- ✅ Transaction safety
- ✅ Production-ready code
