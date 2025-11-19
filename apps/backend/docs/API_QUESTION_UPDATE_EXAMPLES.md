# Update Question API - Complete Request Body Examples

## API Endpoint

```
PATCH /api/v1/questions/:id
```

## Authentication

```
Authorization: Bearer <your_jwt_token>
```

## Comprehensive Request Body Examples

### 1. Update MCQ Question - Options and Correct Answers

#### Example 1.1: Update MCQ Single Choice Question (Complete)

```json
{
  "questionText": "Which of the following is the correct way to declare a block-scoped variable in JavaScript?",
  "questionData": {
    "options": [
      {
        "id": "opt-1",
        "text": "var myVariable",
        "isCorrect": false,
        "explanation": "var is function-scoped, not block-scoped"
      },
      {
        "id": "opt-2",
        "text": "let myVariable",
        "isCorrect": true,
        "explanation": "let creates a block-scoped variable"
      },
      {
        "id": "opt-3",
        "text": "const myVariable",
        "isCorrect": false,
        "explanation": "const is also block-scoped but creates immutable bindings"
      },
      {
        "id": "opt-4",
        "text": "function myVariable",
        "isCorrect": false,
        "explanation": "This declares a function, not a variable"
      }
    ],
    "correctAnswers": ["opt-2"],
    "explanation": "In JavaScript ES6+, 'let' and 'const' are block-scoped, while 'var' is function-scoped.",
    "allowPartialCredit": false
  },
  "points": 10,
  "difficulty": "medium",
  "order": 1,
  "timeLimit": 120,
  "skillTags": ["javascript", "variables", "es6"],
  "isRequired": true,
  "metadata": {
    "tags": ["fundamentals", "syntax"],
    "source": "internal",
    "version": "2.0.0",
    "aiGenerated": false
  }
}
```

#### Example 1.2: Update MCQ Multiple Choice Question

```json
{
  "questionText": "Which of the following are valid ways to create an array in JavaScript? (Select all that apply)",
  "questionData": {
    "options": [
      {
        "id": "opt-1",
        "text": "let arr = []",
        "isCorrect": true,
        "explanation": "Array literal notation"
      },
      {
        "id": "opt-2",
        "text": "let arr = new Array()",
        "isCorrect": true,
        "explanation": "Array constructor"
      },
      {
        "id": "opt-3",
        "text": "let arr = Array.of(1, 2, 3)",
        "isCorrect": true,
        "explanation": "Array.of() static method"
      },
      {
        "id": "opt-4",
        "text": "let arr = Array.create()",
        "isCorrect": false,
        "explanation": "Array.create() does not exist"
      },
      {
        "id": "opt-5",
        "text": "let arr = Array.from('hello')",
        "isCorrect": true,
        "explanation": "Array.from() creates array from iterable"
      }
    ],
    "correctAnswers": ["opt-1", "opt-2", "opt-3", "opt-5"],
    "explanation": "JavaScript provides multiple ways to create arrays including literals, constructors, and static methods.",
    "allowPartialCredit": true
  },
  "points": 15,
  "difficulty": "medium"
}
```

#### Example 1.3: Update Only Options (Partial Update)

```json
{
  "questionData": {
    "options": [
      {
        "id": "opt-1",
        "text": "Updated option 1 text",
        "isCorrect": false
      },
      {
        "id": "opt-2",
        "text": "Updated option 2 text",
        "isCorrect": true
      },
      {
        "id": "opt-3",
        "text": "Updated option 3 text",
        "isCorrect": false
      }
    ],
    "correctAnswers": ["opt-2"]
  }
}
```

#### Example 1.4: Update Correct Answers Only

```json
{
  "questionData": {
    "correctAnswers": ["opt-3", "opt-4"]
  }
}
```

---

### 2. Update Code Question - Language, Test Cases, Starter Code

#### Example 2.1: Update Code Question (Complete)

```json
{
  "questionText": "Write a function that adds two numbers and returns the result.",
  "questionData": {
    "language": "javascript",
    "starterCode": "function add(a, b) {\n  // Write your code here\n  \n}",
    "testCases": [
      {
        "input": "5, 3",
        "expectedOutput": "8",
        "isHidden": false
      },
      {
        "input": "10, 20",
        "expectedOutput": "30",
        "isHidden": false
      },
      {
        "input": "-5, 5",
        "expectedOutput": "0",
        "isHidden": false
      },
      {
        "input": "100, 200",
        "expectedOutput": "300",
        "isHidden": true
      },
      {
        "input": "0, 0",
        "expectedOutput": "0",
        "isHidden": true
      }
    ],
    "solution": "function add(a, b) {\n  return a + b;\n}"
  },
  "points": 20,
  "difficulty": "easy",
  "timeLimit": 600,
  "skillTags": ["javascript", "functions", "basic-math"],
  "isRequired": true
}
```

#### Example 2.2: Update Code Question - Python

```json
{
  "questionText": "Implement a function to check if a string is a palindrome.",
  "questionData": {
    "language": "python",
    "starterCode": "def is_palindrome(s: str) -> bool:\n    # Write your code here\n    pass",
    "testCases": [
      {
        "input": "\"racecar\"",
        "expectedOutput": "True",
        "isHidden": false
      },
      {
        "input": "\"hello\"",
        "expectedOutput": "False",
        "isHidden": false
      },
      {
        "input": "\"A man a plan a canal Panama\"",
        "expectedOutput": "True",
        "isHidden": true
      }
    ],
    "solution": "def is_palindrome(s: str) -> bool:\n    cleaned = ''.join(c.lower() for c in s if c.isalnum())\n    return cleaned == cleaned[::-1]"
  },
  "points": 25,
  "difficulty": "medium"
}
```

#### Example 2.3: Update Only Test Cases

```json
{
  "questionData": {
    "testCases": [
      {
        "input": "2, 3",
        "expectedOutput": "5",
        "isHidden": false
      },
      {
        "input": "7, 8",
        "expectedOutput": "15",
        "isHidden": false
      },
      {
        "input": "999, 1",
        "expectedOutput": "1000",
        "isHidden": true
      }
    ]
  }
}
```

#### Example 2.4: Update Language and Starter Code

```json
{
  "questionData": {
    "language": "typescript",
    "starterCode": "function calculate(a: number, b: number): number {\n  // Your implementation here\n  return 0;\n}"
  }
}
```

---

### 3. Update AI Interview Question

#### Example 3.1: Update AI Interview Question (Complete)

```json
{
  "questionText": "Describe your experience with microservices architecture and explain how you would design a scalable e-commerce platform.",
  "questionData": {
    "prompt": "Evaluate the candidate's understanding of microservices architecture, scalability principles, and practical system design. Pay attention to: 1) Clear explanation of microservices concepts, 2) Consideration of scalability, reliability, and maintainability, 3) Practical design decisions with trade-offs, 4) Communication clarity and structured thinking.",
    "evaluationCriteria": [
      "microservices understanding",
      "scalability principles",
      "system design skills",
      "trade-off analysis",
      "communication clarity",
      "practical experience",
      "problem-solving approach"
    ],
    "expectedDuration": 900
  },
  "points": 50,
  "difficulty": "hard",
  "timeLimit": 1200,
  "skillTags": ["system-design", "microservices", "architecture", "scalability"],
  "isRequired": true,
  "metadata": {
    "tags": ["senior-level", "architecture"],
    "source": "internal",
    "version": "1.0.0",
    "aiGenerated": false
  }
}
```

#### Example 3.2: Update AI Interview - Evaluation Criteria Only

```json
{
  "questionData": {
    "evaluationCriteria": [
      "technical knowledge",
      "problem-solving",
      "communication",
      "critical thinking",
      "creativity",
      "experience depth"
    ]
  }
}
```

#### Example 3.3: Update AI Interview - Prompt Only

```json
{
  "questionData": {
    "prompt": "Updated evaluation prompt: Assess the candidate's ability to explain complex technical concepts in simple terms. Focus on clarity, accuracy, and pedagogical skills."
  }
}
```

---

### 4. Partial Updates - Common Scenarios

#### Example 4.1: Update Only Question Text

```json
{
  "questionText": "This is the updated question text with more clarity and better wording."
}
```

#### Example 4.2: Update Only Points and Difficulty

```json
{
  "points": 15,
  "difficulty": "hard"
}
```

#### Example 4.3: Update Only Time Limit

```json
{
  "timeLimit": 300
}
```

#### Example 4.4: Remove Time Limit

```json
{
  "timeLimit": null
}
```

#### Example 4.5: Update Order Position

```json
{
  "order": 5
}
```

#### Example 4.6: Remove Order (Use Creation Time)

```json
{
  "order": null
}
```

#### Example 4.7: Update Skill Tags

```json
{
  "skillTags": ["javascript", "es6", "promises", "async-await"]
}
```

#### Example 4.8: Update Required Status

```json
{
  "isRequired": false
}
```

#### Example 4.9: Update Metadata Only

```json
{
  "metadata": {
    "tags": ["updated", "revised", "v2"],
    "source": "leetcode",
    "version": "2.1.0",
    "aiGenerated": true
  }
}
```

#### Example 4.10: Update Multiple Fields

```json
{
  "questionText": "Updated question text",
  "points": 20,
  "difficulty": "hard",
  "timeLimit": 240,
  "skillTags": ["advanced", "expert"],
  "isRequired": true
}
```

---

### 5. Complex Update Scenarios

#### Example 5.1: Change MCQ Options Structure Completely

```json
{
  "questionText": "Which HTTP methods are idempotent?",
  "questionData": {
    "options": [
      {
        "id": "opt-1",
        "text": "GET",
        "isCorrect": true,
        "explanation": "GET requests should not modify server state"
      },
      {
        "id": "opt-2",
        "text": "POST",
        "isCorrect": false,
        "explanation": "POST is not idempotent - repeated requests may create multiple resources"
      },
      {
        "id": "opt-3",
        "text": "PUT",
        "isCorrect": true,
        "explanation": "PUT is idempotent - repeated identical requests have the same effect"
      },
      {
        "id": "opt-4",
        "text": "DELETE",
        "isCorrect": true,
        "explanation": "DELETE is idempotent - deleting the same resource multiple times has the same effect"
      },
      {
        "id": "opt-5",
        "text": "PATCH",
        "isCorrect": false,
        "explanation": "PATCH is not necessarily idempotent"
      }
    ],
    "correctAnswers": ["opt-1", "opt-3", "opt-4"],
    "explanation": "GET, PUT, and DELETE are idempotent HTTP methods according to RFC standards.",
    "allowPartialCredit": true
  },
  "points": 20,
  "difficulty": "medium"
}
```

#### Example 5.2: Add Explanations to Existing MCQ

```json
{
  "questionData": {
    "options": [
      {
        "id": "opt-1",
        "text": "Existing option 1 text",
        "isCorrect": false,
        "explanation": "Newly added explanation for option 1"
      },
      {
        "id": "opt-2",
        "text": "Existing option 2 text",
        "isCorrect": true,
        "explanation": "Newly added explanation for option 2"
      }
    ],
    "explanation": "General explanation for the entire question - why option 2 is correct."
  }
}
```

#### Example 5.3: Update Code Question - Add Hidden Test Cases

```json
{
  "questionData": {
    "testCases": [
      {
        "input": "5, 10",
        "expectedOutput": "15",
        "isHidden": false
      },
      {
        "input": "0, 0",
        "expectedOutput": "0",
        "isHidden": false
      },
      {
        "input": "-999999, 999999",
        "expectedOutput": "0",
        "isHidden": true
      },
      {
        "input": "123456, 654321",
        "expectedOutput": "777777",
        "isHidden": true
      }
    ]
  }
}
```

#### Example 5.4: Switch Language for Code Question

```json
{
  "questionData": {
    "language": "python",
    "starterCode": "def solve(n: int) -> int:\n    # Write your solution here\n    pass",
    "testCases": [
      {
        "input": "5",
        "expectedOutput": "120",
        "isHidden": false
      }
    ],
    "solution": "def solve(n: int) -> int:\n    if n <= 1:\n        return 1\n    return n * solve(n - 1)"
  }
}
```

---

## Important Notes

### 1. Validation Rules

- **Question Type**: Cannot be changed (immutable)
- **Assessment ID**: Cannot be changed (immutable)
- **MCQ Options**: Must have at least 2 options
- **Order**: Must be unique within assessment (if provided)
- **Points**: Must be between 0 and 1000
- **Time Limit**: Must be between 10 and 7200 seconds (if provided)
- **Skill Tags**: Maximum 20 tags
- **Question Text**: Maximum 10,000 characters

### 2. Authorization

- **Admin**: Can update any question
- **Member**: Can only update questions in their own assessments
- **Student**: Cannot update questions

### 3. Partial Updates

- All fields are optional
- Only send the fields you want to update
- Fields not included will remain unchanged
- Setting a field to `null` removes its value (where applicable)

### 4. Question Data Structure

The `questionData` field structure depends on the existing question type:

- **MCQ (Single/Multiple)**: Use `MCQQuestionDataDto` structure
- **Code**: Use `CodeQuestionDataDto` structure
- **AI Interview**: Use `AIInterviewQuestionDataDto` structure
- **Short Answer/Essay**: Can be `null` or empty object

### 5. Best Practices

- Update one aspect at a time for clarity
- Use descriptive commit messages
- Test updates in development environment first
- Validate `correctAnswers` match option IDs in MCQ questions
- Ensure hidden test cases are comprehensive for code questions
- Provide clear evaluation criteria for AI interview questions

### 6. Response Format

The API returns the complete updated question with all fields:

```json
{
  "statusCode": 200,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/api/v1/questions/550e8400-e29b-41d4-a716-446655440000",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "assessmentId": "...",
    "questionType": "mcq_single",
    "questionText": "Updated question text",
    "questionData": { ... },
    "points": 15,
    "difficulty": "medium",
    "order": 1,
    "timeLimit": 120,
    "skillTags": ["javascript", "es6"],
    "isRequired": true,
    "metadata": { ... },
    "createdAt": "2024-01-15T09:00:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

---

## Testing Recommendations

### Test Case 1: Update Question Text Only

```bash
curl -X PATCH https://api.example.com/api/v1/questions/{id} \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"questionText": "Updated text"}'
```

### Test Case 2: Update MCQ Options

```bash
curl -X PATCH https://api.example.com/api/v1/questions/{id} \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "questionData": {
      "options": [
        {"id": "opt-1", "text": "Option 1", "isCorrect": false},
        {"id": "opt-2", "text": "Option 2", "isCorrect": true}
      ],
      "correctAnswers": ["opt-2"]
    }
  }'
```

### Test Case 3: Update Code Question Test Cases

```bash
curl -X PATCH https://api.example.com/api/v1/questions/{id} \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "questionData": {
      "testCases": [
        {"input": "5, 3", "expectedOutput": "8", "isHidden": false},
        {"input": "10, 20", "expectedOutput": "30", "isHidden": true}
      ]
    }
  }'
```

---

## Error Handling

### Common Error Responses

#### 400 Bad Request - Invalid Data

```json
{
  "statusCode": 400,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/api/v1/questions/550e8400-e29b-41d4-a716-446655440000",
  "error": "Bad Request",
  "message": "Validation failed",
  "details": ["MCQ question must have at least 2 options", "Points must be between 0 and 1000"]
}
```

#### 403 Forbidden - Unauthorized Access

```json
{
  "statusCode": 403,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/api/v1/questions/550e8400-e29b-41d4-a716-446655440000",
  "error": "Forbidden",
  "message": "You do not have permission to update this question"
}
```

#### 404 Not Found

```json
{
  "statusCode": 404,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/api/v1/questions/550e8400-e29b-41d4-a716-446655440000",
  "error": "Not Found",
  "message": "Question not found"
}
```

#### 409 Conflict - Order Already Taken

```json
{
  "statusCode": 409,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/api/v1/questions/550e8400-e29b-41d4-a716-446655440000",
  "error": "Conflict",
  "message": "Order 5 is already taken by another question in this assessment"
}
```

---

## Summary

This API endpoint provides comprehensive update capabilities for all question types with:

- ✅ Full and partial update support
- ✅ Type-safe validation
- ✅ Authorization and security
- ✅ Transaction safety
- ✅ Cache invalidation
- ✅ Comprehensive error handling
- ✅ Production-ready implementation

For any questions or issues, please refer to the main API documentation or contact the development
team.
