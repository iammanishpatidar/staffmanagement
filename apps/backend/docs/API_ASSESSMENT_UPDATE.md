# Assessment Update API Documentation

## Overview

Production-ready API endpoint for updating existing assessments with comprehensive validation,
authorization, and error handling.

**Endpoint:** `PATCH /api/v1/assessments/:id`

**Authentication:** Required (JWT Bearer Token)

**Authorization:** Admin and Member roles only

**Rate Limit:** 20 requests per minute per user

---

## Table of Contents

- [Quick Start](#quick-start)
- [Request Format](#request-format)
- [Response Format](#response-format)
- [Authorization Rules](#authorization-rules)
- [Business Rules](#business-rules)
- [Validation Rules](#validation-rules)
- [Error Handling](#error-handling)
- [Examples](#examples)
- [Testing](#testing)

---

## Quick Start

### Basic Update Request

```bash
curl -X PATCH 'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "title": "Updated Assessment Title",
    "isPublished": true
  }'
```

### Response

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment updated successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "organizationId": "123e4567-e89b-12d3-a456-426614174000",
    "title": "Updated Assessment Title",
    "isPublished": true,
    // ... other fields
    "updatedAt": "2024-01-15T10:30:00.000Z"
  },
  "metadata": {
    "timestamp": "2024-01-15T10:30:00.000Z",
    "path": "/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000"
  }
}
```

---

## Request Format

### URL Parameters

| Parameter | Type | Required | Description     |
| --------- | ---- | -------- | --------------- |
| `id`      | UUID | Yes      | Assessment UUID |

### Request Body (All fields optional - partial update supported)

```typescript
{
  // Basic Information
  domain?: string | null;                    // Subject area (e.g., "JavaScript")
  category?: 'aptitude' | 'soft_skills' | 'technical' | 'communication';
  title?: string;                            // Assessment title (1-200 chars)
  description?: string | null;               // Assessment description (max 5000 chars)
  slug?: string;                            // URL-friendly identifier (must be unique)
  instruction?: string | null;               // Instructions for students (max 5000 chars)

  // Assessment Configuration
  assessmentType?: 'mcq' | 'written' | 'ai_mock_interview';
  creationMethod?: 'manual' | 'ai_generated' | 'hybrid';
  difficultyLevel?: 'easy' | 'medium' | 'hard' | 'expert';
  durationMinutes?: number | null;           // 1-1440 (24 hours)
  totalQuestions?: number | null;            // >= 0
  passingScore?: number | null;              // 0-100 (percentage)
  maxAttempts?: number | null;               // >= 1 (null for unlimited)

  // Publication and Scheduling
  isPublished?: boolean;                     // Visibility to students
  isActive?: boolean;                        // Active status
  scheduledStartAt?: string | null;         // ISO 8601 date string
  scheduledEndAt?: string | null;           // ISO 8601 date string (must be after start)

  // Advanced Configuration
  settings?: {
    allowReview?: boolean;
    showResults?: boolean;
    randomizeQuestions?: boolean;
    randomizeOptions?: boolean;
    timeLimit?: number;                      // 1-1440 minutes
    allowPause?: boolean;
    requireFullScreen?: boolean;
    allowTabSwitch?: boolean;
    proctoringEnabled?: boolean;
  };

  aiConfig?: {
    model?: string;                          // e.g., "gpt-4"
    temperature?: number;                    // 0-2
    maxTokens?: number;                      // 1-8000
    promptTemplate?: string;                 // max 5000 chars
    evaluationCriteria?: string[];           // Array of strings
  };

  metadata?: {
    tags?: string[];                         // Array of tags (max 50 chars each)
    version?: string;                        // Semantic version (e.g., "1.0.0")
    source?: string;                         // max 100 chars
  };
}
```

---

## Response Format

### Success Response (200 OK)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment updated successfully",
  "data": {
    "id": "string (uuid)",
    "organizationId": "string (uuid)",
    "domain": "string | null",
    "category": "aptitude | soft_skills | technical | communication",
    "createdBy": "string (uuid)",
    "title": "string",
    "description": "string | null",
    "slug": "string",
    "instruction": "string | null",
    "assessmentType": "mcq | written | ai_mock_interview",
    "creationMethod": "manual | ai_generated | hybrid",
    "difficultyLevel": "easy | medium | hard | expert",
    "durationMinutes": "number | null",
    "totalQuestions": "number | null",
    "passingScore": "number | null",
    "maxAttempts": "number | null",
    "isPublished": "boolean",
    "isActive": "boolean",
    "scheduledStartAt": "string (ISO 8601) | null",
    "scheduledEndAt": "string (ISO 8601) | null",
    "settings": "object | null",
    "aiConfig": "object | null",
    "metadata": "object | null",
    "createdAt": "string (ISO 8601)",
    "updatedAt": "string (ISO 8601)"
  },
  "metadata": {
    "timestamp": "string (ISO 8601)",
    "path": "string"
  }
}
```

---

## Authorization Rules

### Role-Based Access Control

1. **Admin Users**
   - ✅ Can update ANY assessment
   - ✅ Full access to all organizations
   - ✅ No ownership checks required

2. **Member Users**
   - ✅ Can update assessments they created
   - ❌ Cannot update assessments created by others
   - ✅ Organization ownership verified
   - ⚠️ Must match `createdBy` field

3. **Student Users**
   - ❌ Cannot update any assessments
   - ❌ Blocked at controller level

### Permission Flow

```
Request → JWT Auth → Role Check (Admin/Member only) →
  → Find Assessment → Verify Ownership (if Member) →
  → Validate & Update → Return Response
```

---

## Business Rules

### Immutable Fields

These fields **CANNOT** be changed via update:

- ❌ `organizationId` - Assessments cannot be transferred between organizations
- ❌ `createdBy` - Original creator is immutable
- ❌ `id` - Primary key is immutable

### Partial Update Support

- ✅ Only provided fields are updated
- ✅ Omitted fields remain unchanged
- ✅ JSONB fields (settings, aiConfig, metadata) are **merged** with existing values
- ⚠️ To remove a field, explicitly set it to `null`

### Slug Uniqueness

- ✅ Slug must be unique within organization
- ✅ If slug conflicts, automatic suffix is added (e.g., `slug-2`, `slug-3`)
- ✅ Slug format: lowercase alphanumeric with hyphens only
- ⚠️ Current assessment excluded from uniqueness check

### Scheduled Dates

- ✅ `scheduledEndAt` must be after `scheduledStartAt`
- ✅ Dates must be valid ISO 8601 format
- ⚠️ Both dates validated together (including existing + new)
- ⚠️ No past date validation (allows backdating if needed)

### Transaction Safety

- ✅ All updates performed in database transaction
- ✅ Automatic rollback on any error
- ✅ Cache invalidation after successful update
- ✅ Optimistic locking via TypeORM

---

## Validation Rules

### String Fields

| Field         | Min Length | Max Length | Format                       |
| ------------- | ---------- | ---------- | ---------------------------- |
| `domain`      | 1          | 200        | Any string                   |
| `title`       | 1          | 200        | Any string                   |
| `description` | -          | 5000       | Any string                   |
| `slug`        | 1          | 200        | `^[a-z0-9]+(?:-[a-z0-9]+)*$` |
| `instruction` | -          | 5000       | Any string                   |

### Numeric Fields

| Field             | Min | Max  | Type    |
| ----------------- | --- | ---- | ------- |
| `durationMinutes` | 1   | 1440 | Integer |
| `totalQuestions`  | 0   | -    | Integer |
| `passingScore`    | 0   | 100  | Decimal |
| `maxAttempts`     | 1   | -    | Integer |

### Enum Fields

| Field             | Values                                                  |
| ----------------- | ------------------------------------------------------- |
| `category`        | `aptitude`, `soft_skills`, `technical`, `communication` |
| `assessmentType`  | `mcq`, `written`, `ai_mock_interview`                   |
| `creationMethod`  | `manual`, `ai_generated`, `hybrid`                      |
| `difficultyLevel` | `easy`, `medium`, `hard`, `expert`                      |

### Date Fields

- Must be valid ISO 8601 format: `YYYY-MM-DDTHH:mm:ss.sssZ`
- Example: `2024-12-31T23:59:59.000Z`
- Both `scheduledStartAt` and `scheduledEndAt` are optional
- If both provided, end must be after start

---

## Error Handling

### Error Response Format

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Error description",
  "error": "Error type"
}
```

### HTTP Status Codes

| Code | Status                | Description                       |
| ---- | --------------------- | --------------------------------- |
| 200  | OK                    | Assessment updated successfully   |
| 400  | Bad Request           | Validation failed or invalid data |
| 401  | Unauthorized          | Missing or invalid JWT token      |
| 403  | Forbidden             | Insufficient permissions          |
| 404  | Not Found             | Assessment doesn't exist          |
| 409  | Conflict              | Slug already taken                |
| 429  | Too Many Requests     | Rate limit exceeded               |
| 500  | Internal Server Error | Unexpected server error           |

### Common Error Scenarios

#### 400 Bad Request

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid assessment ID format. Must be a valid UUID."
}
```

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Request body is required. Please provide at least one field to update."
}
```

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Scheduled end date must be after scheduled start date"
}
```

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Passing score must not exceed 100"
}
```

#### 401 Unauthorized

```json
{
  "success": false,
  "statusCode": 401,
  "message": "Authentication token is required"
}
```

#### 403 Forbidden

```json
{
  "success": false,
  "statusCode": 403,
  "message": "You do not have permission to update this assessment. You can only update assessments you created for your organization."
}
```

#### 404 Not Found

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Assessment with ID 550e8400-e29b-41d4-a716-446655440000 not found"
}
```

#### 409 Conflict

```json
{
  "success": false,
  "statusCode": 409,
  "message": "Slug \"javascript-assessment\" is already taken by another assessment in this organization"
}
```

#### 429 Too Many Requests

```json
{
  "success": false,
  "statusCode": 429,
  "message": "Too many requests from your account. Please try again later."
}
```

---

## Examples

### Example 1: Publish an Assessment

**Request:**

```bash
curl -X PATCH 'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "isPublished": true
  }'
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment updated successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "isPublished": true
    // ... other fields remain unchanged
  }
}
```

---

### Example 2: Update Basic Information

**Request:**

```bash
curl -X PATCH 'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "title": "Advanced JavaScript Mastery Assessment",
    "description": "A comprehensive assessment for advanced JavaScript developers covering ES6+, async patterns, and more.",
    "difficultyLevel": "hard",
    "passingScore": 85
  }'
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment updated successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "Advanced JavaScript Mastery Assessment",
    "description": "A comprehensive assessment for advanced JavaScript developers covering ES6+, async patterns, and more.",
    "difficultyLevel": "hard",
    "passingScore": 85,
    "updatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

---

### Example 3: Update Schedule

**Request:**

```bash
curl -X PATCH 'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "scheduledStartAt": "2024-12-15T00:00:00.000Z",
    "scheduledEndAt": "2024-12-31T23:59:59.000Z",
    "isPublished": true
  }'
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment updated successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "scheduledStartAt": "2024-12-15T00:00:00.000Z",
    "scheduledEndAt": "2024-12-31T23:59:59.000Z",
    "isPublished": true,
    "updatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

---

### Example 4: Update Settings (Merge)

**Request:**

```bash
curl -X PATCH 'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "settings": {
      "randomizeQuestions": true,
      "proctoringEnabled": true
    }
  }'
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment updated successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "settings": {
      "allowReview": true, // Existing value preserved
      "showResults": false, // Existing value preserved
      "randomizeQuestions": true, // Updated
      "proctoringEnabled": true // Updated
    },
    "updatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

---

### Example 5: Comprehensive Update

**Request:**

```bash
curl -X PATCH 'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "title": "Expert JavaScript Assessment",
    "description": "The ultimate JavaScript assessment for senior developers.",
    "difficultyLevel": "expert",
    "durationMinutes": 180,
    "totalQuestions": 50,
    "passingScore": 90,
    "maxAttempts": 1,
    "isPublished": true,
    "settings": {
      "allowReview": false,
      "showResults": false,
      "randomizeQuestions": true,
      "randomizeOptions": true,
      "requireFullScreen": true,
      "allowTabSwitch": false,
      "proctoringEnabled": true
    },
    "metadata": {
      "tags": ["javascript", "expert", "senior", "enterprise"],
      "version": "3.0.0"
    }
  }'
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment updated successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "organizationId": "123e4567-e89b-12d3-a456-426614174000",
    "domain": "JavaScript",
    "category": "technical",
    "createdBy": "789e4567-e89b-12d3-a456-426614174000",
    "title": "Expert JavaScript Assessment",
    "description": "The ultimate JavaScript assessment for senior developers.",
    "slug": "javascript-fundamentals-assessment",
    "instruction": "Please read each question carefully.",
    "assessmentType": "mcq",
    "creationMethod": "manual",
    "difficultyLevel": "expert",
    "durationMinutes": 180,
    "totalQuestions": 50,
    "passingScore": 90,
    "maxAttempts": 1,
    "isPublished": true,
    "isActive": true,
    "scheduledStartAt": null,
    "scheduledEndAt": null,
    "settings": {
      "allowReview": false,
      "showResults": false,
      "randomizeQuestions": true,
      "randomizeOptions": true,
      "requireFullScreen": true,
      "allowTabSwitch": false,
      "proctoringEnabled": true
    },
    "aiConfig": {},
    "metadata": {
      "tags": ["javascript", "expert", "senior", "enterprise"],
      "version": "3.0.0"
    },
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  },
  "metadata": {
    "timestamp": "2024-01-15T10:30:00.000Z",
    "path": "/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000"
  }
}
```

---

## Testing

### Manual Testing Checklist

#### 1. Authentication & Authorization

- [ ] Test without JWT token (should return 401)
- [ ] Test with expired JWT token (should return 401)
- [ ] Test as student role (should return 403)
- [ ] Test as member updating own assessment (should succeed)
- [ ] Test as member updating others' assessment (should return 403)
- [ ] Test as admin updating any assessment (should succeed)

#### 2. Validation

- [ ] Test with invalid UUID format (should return 400)
- [ ] Test with empty request body (should return 400)
- [ ] Test with invalid enum values (should return 400)
- [ ] Test with invalid date format (should return 400)
- [ ] Test with end date before start date (should return 400)
- [ ] Test with passing score > 100 (should return 400)
- [ ] Test with negative duration (should return 400)

#### 3. Business Logic

- [ ] Test partial update (only title)
- [ ] Test multiple fields update
- [ ] Test JSONB merge (settings, aiConfig, metadata)
- [ ] Test slug uniqueness with conflicts
- [ ] Test scheduled dates validation
- [ ] Test publishing assessment

#### 4. Error Handling

- [ ] Test non-existent assessment (should return 404)
- [ ] Test duplicate slug (should return 409)
- [ ] Test rate limiting (20+ requests/minute)
- [ ] Test database connection failure

#### 5. Performance

- [ ] Measure response time for simple update
- [ ] Measure response time for complex update
- [ ] Verify cache invalidation
- [ ] Verify transaction rollback on error

### Automated Test Example (Jest)

```typescript
describe('PATCH /api/v1/assessments/:id', () => {
  let authToken: string;
  let assessmentId: string;

  beforeAll(async () => {
    // Login and get auth token
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.com', password: 'password' });
    authToken = loginRes.body.data.accessToken;

    // Create test assessment
    const createRes = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        /* assessment data */
      });
    assessmentId = createRes.body.data.id;
  });

  it('should update assessment successfully', async () => {
    const res = await request(app)
      .patch(`/api/v1/assessments/${assessmentId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Updated Title',
        isPublished: true,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.title).toBe('Updated Title');
    expect(res.body.data.isPublished).toBe(true);
  });

  it('should return 400 for invalid UUID', async () => {
    const res = await request(app)
      .patch('/api/v1/assessments/invalid-uuid')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Updated Title' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('should return 404 for non-existent assessment', async () => {
    const res = await request(app)
      .patch('/api/v1/assessments/550e8400-e29b-41d4-a716-446655440099')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Updated Title' });

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
```

---

## Performance Considerations

### Optimization Strategies

1. **Database Queries**
   - ✅ Selective field loading (only needed fields)
   - ✅ Transaction batching
   - ✅ Indexed foreign keys

2. **Caching**
   - ✅ Cache invalidation on update
   - ✅ Pattern-based cache clearing
   - ⚠️ Consider cache-aside pattern for reads

3. **Validation**
   - ✅ Early validation (before DB queries)
   - ✅ Fail-fast approach
   - ✅ Class-validator decorators

4. **Logging**
   - ✅ Structured logging with context
   - ✅ Performance metrics (duration)
   - ✅ Debug mode for development

### Expected Performance

| Metric                  | Target      | Typical   |
| ----------------------- | ----------- | --------- |
| Response Time (simple)  | < 100ms     | 50-80ms   |
| Response Time (complex) | < 200ms     | 100-150ms |
| Database Queries        | 2-4 queries | 3 queries |
| Memory Usage            | < 50MB      | ~30MB     |

---

## Security Considerations

### Authentication & Authorization

- ✅ JWT token validation on every request
- ✅ Role-based access control (RBAC)
- ✅ Ownership validation for members
- ✅ Immutable fields protection

### Input Validation

- ✅ Schema validation (class-validator)
- ✅ Type safety (TypeScript)
- ✅ SQL injection prevention (TypeORM parameterized queries)
- ✅ XSS prevention (input sanitization)

### Rate Limiting

- ✅ 20 requests per minute per user
- ✅ IP-based throttling
- ✅ User-based throttling

### Data Integrity

- ✅ Database transactions
- ✅ Foreign key constraints
- ✅ Unique constraints
- ✅ Check constraints

---

## Troubleshooting

### Common Issues

#### Issue: "Invalid assessment ID format"

**Cause:** Assessment ID is not a valid UUID **Solution:** Ensure the ID is a valid UUID v4 format

#### Issue: "Assessment not found"

**Cause:** Assessment doesn't exist or was deleted **Solution:** Verify the assessment ID and check
if it exists

#### Issue: "You do not have permission to update this assessment"

**Cause:** Member trying to update assessment created by another user **Solution:** Switch to admin
account or use the correct assessment creator account

#### Issue: "Slug already taken"

**Cause:** Another assessment in the same organization has the same slug **Solution:** Use a
different slug or let the system auto-generate one

#### Issue: "Scheduled end date must be after scheduled start date"

**Cause:** Invalid date range **Solution:** Ensure end date is after start date, or update both
dates together

---

## Changelog

### Version 1.0.0 (2024-01-15)

- ✅ Initial release
- ✅ Partial update support
- ✅ JSONB merge for nested objects
- ✅ Comprehensive validation
- ✅ Role-based authorization
- ✅ Rate limiting
- ✅ Transaction support
- ✅ Cache invalidation

---

## Support

For issues or questions:

- 📧 Email: support@example.com
- 📚 Documentation: https://docs.example.com
- 🐛 Bug Reports: https://github.com/example/issues
- 💬 Slack: #assessment-api

---

**Last Updated:** 2024-01-15 **API Version:** v1 **Document Version:** 1.0.0
