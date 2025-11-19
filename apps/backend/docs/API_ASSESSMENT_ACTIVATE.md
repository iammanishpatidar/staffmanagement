# Activate Assessment API - Complete Documentation

## Overview

The **Activate Assessment API** enables administrators and organization members to activate
assessments, making them available for student attempts. This endpoint provides a flexible way to
control assessment availability independently from the publish status.

**Endpoint:** `POST /api/v1/assessments/:id/activate`

**Status:** ✅ Production Ready

---

## Table of Contents

1. [Key Features](#key-features)
2. [Business Logic](#business-logic)
3. [Request Specification](#request-specification)
4. [Response Specification](#response-specification)
5. [Authorization Rules](#authorization-rules)
6. [Error Handling](#error-handling)
7. [Use Cases](#use-cases)
8. [Implementation Details](#implementation-details)
9. [Testing Guide](#testing-guide)
10. [Examples](#examples)

---

## Key Features

### Core Functionality

- ✅ Activates inactive assessments
- ✅ Works with both published and unpublished assessments
- ✅ Preserves isPublished status (only modifies isActive)
- ✅ Provides contextual status messages
- ✅ Role-based access control
- ✅ Comprehensive validation
- ✅ Atomic database transactions
- ✅ Cache invalidation
- ✅ Detailed logging and monitoring

### Security Features

- 🔒 JWT authentication required
- 🔒 Role-based authorization (admin, member)
- 🔒 Organization ownership validation for members
- 🔒 Rate limiting (10 requests per minute)
- 🔒 Input validation and sanitization
- 🔒 SQL injection prevention

### Performance Features

- ⚡ Atomic database operations
- ⚡ Optimized queries with specific field selection
- ⚡ Automatic cache invalidation
- ⚡ Transaction support for data integrity
- ⚡ Response time monitoring

---

## Business Logic

### State Management

The assessment entity has two key flags:

- **isPublished**: Controls public visibility and listing
- **isActive**: Controls availability for student attempts

This endpoint specifically manages the `isActive` flag:

```
Before Activation:
{
  isPublished: true/false,  // Unchanged
  isActive: false           // Will be set to true
}

After Activation:
{
  isPublished: true/false,  // Unchanged
  isActive: true            // Now active
}
```

### Validation Rules

1. **UUID Format**: Assessment ID must be a valid UUID
2. **Assessment Existence**: Assessment must exist and not be deleted
3. **User Permission**: User must have activation rights
4. **Current State**: Assessment must not already be active
5. **Organization Ownership**: Members can only activate their org's assessments

### Process Flow

```
1. Validate Request
   ├─ Check UUID format
   ├─ Verify authentication
   └─ Validate user role

2. Fetch Assessment
   ├─ Load from database
   ├─ Check existence
   └─ Verify not deleted

3. Check Permissions
   ├─ Admin: Full access
   └─ Member: Organization ownership

4. Validate State
   └─ Ensure not already active

5. Activate Assessment
   ├─ Start transaction
   ├─ Update isActive to true
   ├─ Update timestamp
   └─ Commit transaction

6. Post-Processing
   ├─ Invalidate caches
   ├─ Build response
   └─ Log operation

7. Return Success Response
```

---

## Request Specification

### Endpoint Details

```
Method: POST
Path: /api/v1/assessments/:id/activate
Content-Type: application/json
Authorization: Bearer <jwt_token>
```

### Path Parameters

| Parameter | Type   | Required | Description     | Example                              |
| --------- | ------ | -------- | --------------- | ------------------------------------ |
| id        | string | Yes      | Assessment UUID | 550e8400-e29b-41d4-a716-446655440000 |

### Headers

| Header        | Type   | Required | Description              |
| ------------- | ------ | -------- | ------------------------ |
| Authorization | string | Yes      | JWT Bearer token         |
| Content-Type  | string | Yes      | Must be application/json |

### Request Body

**No request body required** - This is a state-changing operation without additional data.

---

## Response Specification

### Success Response (200 OK)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment activated successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "JavaScript Fundamentals Assessment",
    "description": "Comprehensive assessment covering JavaScript basics",
    "slug": "javascript-fundamentals-assessment",
    "category": "technical",
    "assessmentType": "skill_test",
    "difficultyLevel": "intermediate",
    "durationMinutes": 60,
    "totalQuestions": 25,
    "passingScore": 70,
    "maxAttempts": 3,
    "isPublished": true,
    "isActive": true,
    "activatedAt": "2024-01-15T10:30:00.000Z",
    "statusMessage": "Assessment is now active and available for student attempts.",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  },
  "metadata": {
    "timestamp": "2024-01-15T10:30:00.000Z",
    "path": "/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/activate",
    "duration": "145ms"
  }
}
```

### Response Fields

| Field              | Type    | Description                          |
| ------------------ | ------- | ------------------------------------ |
| success            | boolean | Always true for successful responses |
| statusCode         | number  | HTTP status code (200)               |
| message            | string  | Human-readable success message       |
| data.id            | string  | Assessment UUID                      |
| data.title         | string  | Assessment title                     |
| data.slug          | string  | URL-friendly slug                    |
| data.isPublished   | boolean | Publication status (unchanged)       |
| data.isActive      | boolean | Active status (now true)             |
| data.activatedAt   | string  | ISO 8601 timestamp of activation     |
| data.statusMessage | string  | Contextual message about activation  |
| metadata.timestamp | string  | Response generation timestamp        |
| metadata.path      | string  | Request path                         |
| metadata.duration  | string  | Request processing time              |

### Status Messages

The `statusMessage` field provides context based on the assessment's publish state:

**Published Assessment:**

```
"Assessment is now active and available for student attempts."
```

**Unpublished Assessment:**

```
"Assessment is now active but not published. It can be accessed directly but is not publicly listed."
```

---

## Authorization Rules

### Role-Based Access Control

| Role    | Access | Scope                        |
| ------- | ------ | ---------------------------- |
| Admin   | ✅ Yes | Can activate any assessment  |
| Member  | ✅ Yes | Can activate org assessments |
| Student | ❌ No  | Cannot activate assessments  |

### Permission Validation Logic

```typescript
// Admin - Full access
if (user.role === 'admin') {
  return true; // Can activate any assessment
}

// Member - Organization-scoped access
if (user.role === 'member') {
  // Check if assessment belongs to user's organization
  const userOrganizations = await getUserOrganizations(user.id);
  if (userOrganizations.includes(assessment.organizationId)) {
    return true;
  }
  throw new ForbiddenException('Assessment not in your organization');
}

// Student - No access
throw new ForbiddenException('Students cannot activate assessments');
```

---

## Error Handling

### Error Response Format

All errors follow a consistent format:

```json
{
  "success": false,
  "statusCode": <http_status_code>,
  "message": "<error_message>",
  "error": "<error_type>",
  "timestamp": "<iso_8601_timestamp>",
  "path": "/api/v1/assessments/:id/activate"
}
```

### Error Scenarios

#### 1. Invalid UUID Format (400)

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid assessment ID format. Please provide a valid UUID.",
  "error": "Bad Request"
}
```

**Cause:** Assessment ID is not a valid UUID format

**Solution:** Ensure the ID parameter is a valid UUID

---

#### 2. Authentication Required (401)

```json
{
  "success": false,
  "statusCode": 401,
  "message": "Unauthorized. Please provide a valid authentication token.",
  "error": "Unauthorized"
}
```

**Cause:** Missing or invalid JWT token

**Solution:** Include valid Bearer token in Authorization header

---

#### 3. Insufficient Permissions (403)

**Student Role:**

```json
{
  "success": false,
  "statusCode": 403,
  "message": "You do not have permission to activate assessments. Only administrators and members can activate assessments.",
  "error": "Forbidden"
}
```

**Wrong Organization:**

```json
{
  "success": false,
  "statusCode": 403,
  "message": "You do not have permission to activate this assessment. You can only activate assessments in your organization.",
  "error": "Forbidden"
}
```

**Cause:** User lacks required permissions

**Solution:** Use an admin or appropriate member account

---

#### 4. Assessment Not Found (404)

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Assessment with ID 550e8400-e29b-41d4-a716-446655440000 not found",
  "error": "Not Found"
}
```

**Cause:** Assessment doesn't exist or has been deleted

**Solution:** Verify the assessment ID is correct

---

#### 5. Already Active (409)

```json
{
  "success": false,
  "statusCode": 409,
  "message": "This assessment is already active and available for student attempts.",
  "error": "Conflict"
}
```

**Cause:** Assessment is already in active state

**Solution:** No action needed - assessment is already active

---

#### 6. Rate Limit Exceeded (429)

```json
{
  "success": false,
  "statusCode": 429,
  "message": "Too many requests from your account. Please try again later.",
  "error": "Too Many Requests"
}
```

**Cause:** Exceeded 10 requests per minute limit

**Solution:** Wait before making another request

---

#### 7. Internal Server Error (500)

```json
{
  "success": false,
  "statusCode": 500,
  "message": "An unexpected error occurred while activating the assessment. Please try again later.",
  "error": "Internal Server Error"
}
```

**Cause:** Unexpected server error

**Solution:** Check server logs and try again

---

## Use Cases

### Use Case 1: Re-activating a Deactivated Assessment

**Scenario:** An assessment was previously deactivated for maintenance and needs to be made
available again.

**Steps:**

1. Identify the assessment ID
2. Call activate endpoint
3. Verify students can now access it

**Example:**

```bash
curl -X POST \
  https://api.example.com/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/activate \
  -H 'Authorization: Bearer <jwt_token>' \
  -H 'Content-Type: application/json'
```

---

### Use Case 2: Activating for Testing (Unpublished)

**Scenario:** Activate an unpublished assessment for internal testing before public release.

**Workflow:**

1. Create assessment (isPublished: false, isActive: false)
2. Activate assessment (isPublished: false, isActive: true)
3. Test with direct links
4. Later publish when ready

**Benefits:**

- Test without public exposure
- Controlled access via direct links
- Gradual rollout capability

---

### Use Case 3: Scheduled Activation

**Scenario:** Activate an assessment at a specific time for a scheduled test.

**Implementation:**

```javascript
// Schedule activation
const scheduleActivation = async (assessmentId, activationTime) => {
  const delay = activationTime.getTime() - Date.now();

  setTimeout(async () => {
    await fetch(`/api/v1/assessments/${assessmentId}/activate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
  }, delay);
};
```

---

### Use Case 4: Bulk Activation

**Scenario:** Activate multiple assessments for a new semester.

**Implementation:**

```javascript
const activateMultipleAssessments = async (assessmentIds) => {
  const results = [];

  for (const id of assessmentIds) {
    try {
      const response = await fetch(`/api/v1/assessments/${id}/activate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();
      results.push({ id, success: true, data });
    } catch (error) {
      results.push({ id, success: false, error: error.message });
    }

    // Respect rate limits
    await sleep(100);
  }

  return results;
};
```

---

## Implementation Details

### Service Layer Implementation

```typescript
async activateAssessment(id: string, user: JwtPayload): Promise<any> {
  // 1. Validate UUID
  if (!this.isValidUUID(id)) {
    throw new BadRequestException('Invalid assessment ID format');
  }

  // 2. Fetch assessment
  const assessment = await this.assessmentRepository.findOne({
    where: { id, deletedAt: null },
    select: ['id', 'organizationId', 'isPublished', 'isActive', ...]
  });

  if (!assessment) {
    throw new NotFoundException(`Assessment with ID ${id} not found`);
  }

  // 3. Validate permission
  await this.validatePublishPermission(assessment, user);

  // 4. Check current state
  if (assessment.isActive) {
    throw new ConflictException('Assessment already active');
  }

  // 5. Activate in transaction
  const result = await this.dataSource.transaction(async (manager) => {
    await manager.update(Assessment, { id }, {
      isActive: true,
      updatedAt: new Date()
    });

    return await manager.findOne(Assessment, { where: { id } });
  });

  // 6. Invalidate caches
  await this.invalidatePublishCaches(id);

  // 7. Build response
  return this.buildActivateResponse(result);
}
```

### Database Transaction

```sql
BEGIN;

-- Update assessment status
UPDATE assessments
SET
  is_active = true,
  updated_at = NOW()
WHERE
  id = $1
  AND deleted_at IS NULL;

COMMIT;
```

### Cache Invalidation

```typescript
private async invalidatePublishCaches(id: string): Promise<void> {
  const cacheKeys = [
    `assessment:${id}`,
    `assessment:list:published`,
    `assessment:list:active`,
    'assessment:stats'
  ];

  await Promise.all(
    cacheKeys.map(key => this.cacheService.del(key))
  );
}
```

---

## Testing Guide

### Unit Tests

```typescript
describe('ActivateAssessment', () => {
  it('should activate inactive assessment', async () => {
    // Arrange
    const assessmentId = 'valid-uuid';
    const user = { sub: 'user-id', role: 'admin' };

    // Act
    const result = await service.activateAssessment(assessmentId, user);

    // Assert
    expect(result.isActive).toBe(true);
    expect(result.activatedAt).toBeDefined();
  });

  it('should throw ConflictException if already active', async () => {
    // Arrange
    const assessmentId = 'active-assessment-id';
    const user = { sub: 'user-id', role: 'admin' };

    // Act & Assert
    await expect(service.activateAssessment(assessmentId, user)).rejects.toThrow(ConflictException);
  });

  it('should throw ForbiddenException for student role', async () => {
    // Arrange
    const assessmentId = 'valid-uuid';
    const user = { sub: 'student-id', role: 'student' };

    // Act & Assert
    await expect(service.activateAssessment(assessmentId, user)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
```

### Integration Tests

```typescript
describe('POST /assessments/:id/activate', () => {
  it('should return 200 and activated assessment', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/assessments/${inactiveAssessmentId}/activate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.isActive).toBe(true);
  });

  it('should return 409 for already active assessment', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/assessments/${activeAssessmentId}/activate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    expect(response.body.success).toBe(false);
  });
});
```

### Manual Testing

```bash
# 1. Create inactive assessment
POST /api/v1/assessments
{
  "title": "Test Assessment",
  "isActive": false
}

# 2. Activate assessment
POST /api/v1/assessments/{id}/activate

# 3. Verify activation
GET /api/v1/assessments/{id}
# Should show isActive: true

# 4. Try to activate again
POST /api/v1/assessments/{id}/activate
# Should return 409 Conflict
```

---

## Examples

### Example 1: Admin Activating Published Assessment

**Request:**

```bash
curl -X POST \
  'https://api.example.com/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000/activate' \
  -H 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' \
  -H 'Content-Type: application/json'
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment activated successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "JavaScript Fundamentals",
    "isPublished": true,
    "isActive": true,
    "activatedAt": "2024-01-15T10:30:00.000Z",
    "statusMessage": "Assessment is now active and available for student attempts."
  }
}
```

---

### Example 2: Member Activating Unpublished Assessment

**Request:**

```bash
curl -X POST \
  'https://api.example.com/api/v1/assessments/660e8400-e29b-41d4-a716-446655440001/activate' \
  -H 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' \
  -H 'Content-Type: application/json'
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment activated successfully",
  "data": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "title": "Internal Testing Assessment",
    "isPublished": false,
    "isActive": true,
    "activatedAt": "2024-01-15T10:35:00.000Z",
    "statusMessage": "Assessment is now active but not published. It can be accessed directly but is not publicly listed."
  }
}
```

---

### Example 3: JavaScript/TypeScript Usage

```typescript
import axios from 'axios';

class AssessmentService {
  private baseUrl = 'https://api.example.com/api/v1';

  async activateAssessment(assessmentId: string, token: string) {
    try {
      const response = await axios.post(
        `${this.baseUrl}/assessments/${assessmentId}/activate`,
        {}, // No body required
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        return {
          success: false,
          error: error.response?.data?.message || 'Unknown error',
          statusCode: error.response?.status,
        };
      }
      throw error;
    }
  }
}

// Usage
const service = new AssessmentService();
const result = await service.activateAssessment(
  '550e8400-e29b-41d4-a716-446655440000',
  'your-jwt-token',
);

if (result.success) {
  console.log('Assessment activated:', result.data.title);
  console.log('Status:', result.data.statusMessage);
} else {
  console.error('Activation failed:', result.error);
}
```

---

### Example 4: React Hook

```typescript
import { useState } from 'react';
import { useAuth } from './useAuth';

export const useActivateAssessment = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { token } = useAuth();

  const activateAssessment = async (assessmentId: string) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/v1/assessments/${assessmentId}/activate`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message);
      }

      const data = await response.json();
      return data.data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { activateAssessment, loading, error };
};

// Usage in component
const AssessmentCard = ({ assessment }) => {
  const { activateAssessment, loading } = useActivateAssessment();

  const handleActivate = async () => {
    try {
      const result = await activateAssessment(assessment.id);
      toast.success(result.statusMessage);
    } catch (error) {
      toast.error('Failed to activate assessment');
    }
  };

  return (
    <button onClick={handleActivate} disabled={loading || assessment.isActive}>
      {loading ? 'Activating...' : assessment.isActive ? 'Active' : 'Activate'}
    </button>
  );
};
```

---

## Best Practices

### 1. Error Handling

Always handle all possible error scenarios:

```typescript
try {
  const result = await activateAssessment(id);
  // Handle success
} catch (error) {
  if (error.statusCode === 409) {
    // Already active - no action needed
    return;
  } else if (error.statusCode === 403) {
    // Permission denied - show appropriate message
    showError('You do not have permission to activate this assessment');
  } else if (error.statusCode === 404) {
    // Not found - redirect or show error
    redirectToAssessmentList();
  } else {
    // Unexpected error - log and show generic message
    logError(error);
    showError('An unexpected error occurred');
  }
}
```

### 2. Rate Limiting

Respect rate limits when making multiple requests:

```typescript
const activateWithRateLimit = async (assessmentIds: string[]) => {
  const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  for (const id of assessmentIds) {
    await activateAssessment(id);
    await delay(100); // 100ms between requests
  }
};
```

### 3. Optimistic Updates

Update UI optimistically for better UX:

```typescript
const optimisticActivate = async (assessment: Assessment) => {
  // Update UI immediately
  updateLocalState({ ...assessment, isActive: true });

  try {
    // Make API call
    await activateAssessment(assessment.id);
  } catch (error) {
    // Revert on error
    updateLocalState(assessment);
    showError('Failed to activate assessment');
  }
};
```

### 4. Logging

Implement comprehensive logging:

```typescript
logger.log(`Activating assessment ${id} by user ${user.id}`);
// ... perform activation
logger.log(`Assessment ${id} activated successfully in ${duration}ms`);
```

---

## Performance Considerations

### Response Time

- **Target:** < 200ms
- **Typical:** 100-150ms
- **Factors:** Database performance, cache status, network latency

### Optimization Tips

1. **Use Database Indexes**
   - Primary key on `id`
   - Index on `deleted_at`
   - Composite index on `(id, deleted_at)`

2. **Cache Wisely**
   - Cache frequently accessed assessments
   - Invalidate only affected cache keys
   - Use TTL appropriate for data volatility

3. **Transaction Efficiency**
   - Keep transactions short
   - Only include necessary operations
   - Use appropriate isolation levels

---

## Security Considerations

### Input Validation

- ✅ UUID format validation
- ✅ SQL injection prevention (parameterized queries)
- ✅ XSS prevention (output encoding)

### Authentication & Authorization

- ✅ JWT validation
- ✅ Role-based access control
- ✅ Organization ownership verification
- ✅ Token expiration handling

### Rate Limiting

- ✅ 10 requests per minute per user
- ✅ IP-based throttling
- ✅ Graceful degradation

---

## Monitoring & Observability

### Key Metrics

```typescript
// Log these metrics for monitoring
{
  endpoint: 'POST /assessments/:id/activate',
  assessmentId: string,
  userId: string,
  userRole: string,
  duration: number,
  success: boolean,
  errorType?: string,
  timestamp: string
}
```

### Alerts

Set up alerts for:

- High error rates (> 5%)
- Slow response times (> 500ms)
- Rate limit violations
- Permission denied attempts

---

## Changelog

### Version 1.0.0 (2024-01-15)

- ✅ Initial implementation
- ✅ Production deployment
- ✅ Documentation completed

---

## Support

For issues or questions:

- **Documentation:** This file
- **API Docs:** `/api-docs` (Swagger)
- **Support:** support@example.com

---

## Related Endpoints

- `POST /api/v1/assessments/:id/publish` - Publish assessment
- `POST /api/v1/assessments/:id/unpublish` - Unpublish assessment
- `POST /api/v1/assessments/:id/deactivate` - Deactivate assessment (future)
- `GET /api/v1/assessments/:id` - Get assessment details
- `PATCH /api/v1/assessments/:id` - Update assessment

---

**Document Version:** 1.0.0  
**Last Updated:** 2024-01-15  
**Status:** ✅ Production Ready
