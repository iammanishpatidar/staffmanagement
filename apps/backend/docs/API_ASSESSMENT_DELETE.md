# Assessment Delete API Documentation

## Overview

The Assessment Delete API endpoint provides secure, production-ready functionality for soft-deleting
assessments. This endpoint implements comprehensive authorization checks, validation, and maintains
data integrity through soft deletion.

**Endpoint**: `DELETE /api/v1/assessments/:id`

**Authentication**: JWT Bearer Token Required

**Authorization**: Admin and Member roles only

---

## Table of Contents

1. [Features](#features)
2. [Business Rules](#business-rules)
3. [API Specification](#api-specification)
4. [Request Format](#request-format)
5. [Response Format](#response-format)
6. [Error Handling](#error-handling)
7. [Authorization Matrix](#authorization-matrix)
8. [Examples](#examples)
9. [Implementation Details](#implementation-details)
10. [Testing](#testing)

---

## Features

### Core Capabilities

- ✅ **Soft Delete**: Assessments are marked as deleted but preserved in database for audit trail
- ✅ **Role-Based Access Control**: Admin and Member roles with granular permissions
- ✅ **Comprehensive Validation**: UUID format validation and existence checks
- ✅ **Transaction Support**: Database operations wrapped in transactions for data integrity
- ✅ **Cache Invalidation**: Automatic cache invalidation for affected organizations
- ✅ **Rate Limiting**: 10 requests per minute per user to prevent abuse
- ✅ **Audit Trail**: Maintains full audit trail with deletion timestamps
- ✅ **Detailed Logging**: Comprehensive logging for monitoring and debugging
- ✅ **Error Handling**: Production-ready error handling with descriptive messages

### Security Features

- JWT authentication required
- Role-based authorization (Admin, Member only)
- Ownership validation for member users
- Protection against double deletion
- Rate limiting to prevent abuse
- Comprehensive input validation

---

## Business Rules

### Authorization Rules

| Role        | Permission                          | Restrictions                             |
| ----------- | ----------------------------------- | ---------------------------------------- |
| **Admin**   | Can delete any assessment           | No restrictions                          |
| **Member**  | Can delete assessments they created | Must own the assessment (be the creator) |
| **Student** | Cannot delete assessments           | Blocked at controller level              |

### Deletion Rules

1. **Soft Delete Only**: Assessments are never physically deleted from the database
2. **Cannot Delete Twice**: Already deleted assessments cannot be deleted again
3. **Existence Check**: Assessment must exist to be deleted
4. **Ownership Validation**: Members can only delete assessments they created
5. **Data Preservation**: All assessment data remains in database for audit purposes
6. **Cache Invalidation**: Organization assessment cache is automatically invalidated

---

## API Specification

### Endpoint

```
DELETE /api/v1/assessments/:id
```

### Headers

| Header          | Value                | Required | Description              |
| --------------- | -------------------- | -------- | ------------------------ |
| `Authorization` | `Bearer <JWT_TOKEN>` | ✅ Yes   | JWT authentication token |
| `Content-Type`  | `application/json`   | ❌ No    | Not required for DELETE  |

### Path Parameters

| Parameter | Type   | Required | Format  | Description                  |
| --------- | ------ | -------- | ------- | ---------------------------- |
| `id`      | string | ✅ Yes   | UUID v4 | Assessment unique identifier |

### Rate Limiting

- **Limit**: 10 requests per minute per user
- **Window**: 60 seconds (rolling window)
- **Scope**: Per authenticated user
- **Response**: 429 Too Many Requests when exceeded

---

## Request Format

### Basic Request

```bash
DELETE /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### cURL Example

```bash
curl -X DELETE \
  'https://api.example.com/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN'
```

### JavaScript/Axios Example

```javascript
import axios from 'axios';

const deleteAssessment = async (assessmentId) => {
  try {
    const response = await axios.delete(
      `https://api.example.com/api/v1/assessments/${assessmentId}`,
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      },
    );

    console.log('Assessment deleted:', response.data);
    return response.data;
  } catch (error) {
    console.error('Delete failed:', error.response?.data);
    throw error;
  }
};

// Usage
deleteAssessment('550e8400-e29b-41d4-a716-446655440000');
```

### TypeScript Example

```typescript
interface DeleteAssessmentResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    id: string;
    title: string;
    deletedAt: string;
  };
  metadata: {
    timestamp: string;
    path: string;
  };
}

const deleteAssessment = async (assessmentId: string): Promise<DeleteAssessmentResponse> => {
  const response = await fetch(`https://api.example.com/api/v1/assessments/${assessmentId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${getAuthToken()}`,
    },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message);
  }

  return response.json();
};
```

---

## Response Format

### Success Response (200 OK)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment deleted successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "JavaScript Fundamentals Assessment",
    "deletedAt": "2024-01-15T10:30:00.000Z"
  },
  "metadata": {
    "timestamp": "2024-01-15T10:30:00.000Z",
    "path": "/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000"
  }
}
```

### Response Fields

| Field                | Type    | Description                                    |
| -------------------- | ------- | ---------------------------------------------- |
| `success`            | boolean | Indicates if the operation was successful      |
| `statusCode`         | number  | HTTP status code (200 for success)             |
| `message`            | string  | Human-readable success message                 |
| `data.id`            | string  | UUID of the deleted assessment                 |
| `data.title`         | string  | Title of the deleted assessment                |
| `data.deletedAt`     | string  | ISO 8601 timestamp when assessment was deleted |
| `metadata.timestamp` | string  | ISO 8601 timestamp of the response             |
| `metadata.path`      | string  | API endpoint path                              |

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

#### 1. Invalid UUID Format (400 Bad Request)

**Scenario**: Provided assessment ID is not a valid UUID v4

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
- Empty or null ID parameter

**Resolution**:

- Ensure ID is a valid UUID v4 format
- Example: `550e8400-e29b-41d4-a716-446655440000`

---

#### 2. Assessment Already Deleted (400 Bad Request)

**Scenario**: Assessment has already been soft-deleted

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Assessment has already been deleted"
}
```

**Causes**:

- Assessment was previously deleted
- Attempting to delete the same assessment twice

**Resolution**:

- Verify assessment exists and is not deleted
- Use GET endpoint to check assessment status

---

#### 3. Unauthorized - Missing Token (401 Unauthorized)

**Scenario**: No JWT token provided in Authorization header

```json
{
  "success": false,
  "statusCode": 401,
  "message": "Authentication token is required"
}
```

**Causes**:

- Missing Authorization header
- Token not in Bearer format
- Empty token string

**Resolution**:

- Include `Authorization: Bearer <token>` header
- Ensure token is valid and not expired

---

#### 4. Forbidden - Student Role (403 Forbidden)

**Scenario**: User with student role attempts to delete assessment

```json
{
  "success": false,
  "statusCode": 403,
  "message": "Students are not allowed to delete assessments. Only administrators and members can delete assessments."
}
```

**Causes**:

- User has student role
- Students are blocked from deletion operations

**Resolution**:

- Only admin and member roles can delete assessments
- Contact administrator for assistance

---

#### 5. Forbidden - Not Assessment Owner (403 Forbidden)

**Scenario**: Member user attempts to delete assessment they didn't create

```json
{
  "success": false,
  "statusCode": 403,
  "message": "You do not have permission to delete this assessment. You can only delete assessments you created for your organization."
}
```

**Causes**:

- Member user trying to delete another member's assessment
- Assessment was created by different user

**Resolution**:

- Members can only delete assessments they created
- Contact administrator or original creator
- Admins can delete any assessment

---

#### 6. Assessment Not Found (404 Not Found)

**Scenario**: Assessment with provided ID doesn't exist

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Assessment with ID 550e8400-e29b-41d4-a716-446655440000 not found"
}
```

**Causes**:

- Invalid assessment ID
- Assessment was physically deleted (rare)
- Assessment never existed

**Resolution**:

- Verify the assessment ID is correct
- Check if assessment exists using GET endpoint

---

#### 7. Rate Limit Exceeded (429 Too Many Requests)

**Scenario**: User exceeded 10 requests per minute limit

```json
{
  "success": false,
  "statusCode": 429,
  "message": "Too many requests from your account. Please try again later."
}
```

**Causes**:

- More than 10 delete requests in 60 seconds
- Automated scripts without rate limiting

**Resolution**:

- Wait for rate limit window to reset
- Implement client-side rate limiting
- Batch deletion operations appropriately

---

#### 8. Internal Server Error (500 Internal Server Error)

**Scenario**: Unexpected server error occurred

```json
{
  "success": false,
  "statusCode": 500,
  "message": "An unexpected error occurred while deleting the assessment. Please try again later."
}
```

**Causes**:

- Database connection issues
- Transaction failures
- Unexpected application errors

**Resolution**:

- Retry the request after a brief delay
- Contact support if problem persists
- Check system status page

---

## Authorization Matrix

### Permission Matrix

| User Role   | Can Delete Own Assessments | Can Delete Other Assessments | Restrictions                  |
| ----------- | -------------------------- | ---------------------------- | ----------------------------- |
| **Admin**   | ✅ Yes                     | ✅ Yes                       | None - full access            |
| **Member**  | ✅ Yes                     | ❌ No                        | Only assessments they created |
| **Student** | ❌ No                      | ❌ No                        | No deletion permissions       |

### Decision Flow

```
DELETE Request
    │
    ├─→ Valid JWT Token?
    │       │
    │       ├─→ No → 401 Unauthorized
    │       │
    │       └─→ Yes
    │           │
    │           ├─→ Valid UUID Format?
    │           │       │
    │           │       ├─→ No → 400 Bad Request
    │           │       │
    │           │       └─→ Yes
    │           │           │
    │           │           ├─→ Assessment Exists?
    │           │           │       │
    │           │           │       ├─→ No → 404 Not Found
    │           │           │       │
    │           │           │       └─→ Yes
    │           │           │           │
    │           │           │           ├─→ Already Deleted?
    │           │           │           │       │
    │           │           │           │       ├─→ Yes → 400 Bad Request
    │           │           │           │       │
    │           │           │           │       └─→ No
    │           │           │           │           │
    │           │           │           │           ├─→ User Role?
    │           │           │           │           │       │
    │           │           │           │           │       ├─→ Student → 403 Forbidden
    │           │           │           │           │       │
    │           │           │           │           │       ├─→ Admin → Soft Delete → 200 OK
    │           │           │           │           │       │
    │           │           │           │           │       └─→ Member
    │           │           │           │           │               │
    │           │           │           │           │               ├─→ Is Creator?
    │           │           │           │           │               │       │
    │           │           │           │           │               │       ├─→ No → 403 Forbidden
    │           │           │           │           │               │       │
    │           │           │           │           │               │       └─→ Yes → Soft Delete → 200 OK
```

---

## Examples

### Example 1: Admin Deletes Any Assessment

**Request**:

```bash
DELETE /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <admin_token>
```

**Response** (200 OK):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment deleted successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "JavaScript Fundamentals Assessment",
    "deletedAt": "2024-01-15T10:30:00.000Z"
  },
  "metadata": {
    "timestamp": "2024-01-15T10:30:00.000Z",
    "path": "/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000"
  }
}
```

---

### Example 2: Member Deletes Own Assessment

**Request**:

```bash
DELETE /api/v1/assessments/789e4567-e89b-12d3-a456-426614174111
Authorization: Bearer <member_token>
```

**Response** (200 OK):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment deleted successfully",
  "data": {
    "id": "789e4567-e89b-12d3-a456-426614174111",
    "title": "Python Advanced Topics",
    "deletedAt": "2024-01-15T10:35:00.000Z"
  },
  "metadata": {
    "timestamp": "2024-01-15T10:35:00.000Z",
    "path": "/api/v1/assessments/789e4567-e89b-12d3-a456-426614174111"
  }
}
```

---

### Example 3: Member Tries to Delete Another Member's Assessment

**Request**:

```bash
DELETE /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <member_token>
```

**Response** (403 Forbidden):

```json
{
  "success": false,
  "statusCode": 403,
  "message": "You do not have permission to delete this assessment. You can only delete assessments you created for your organization."
}
```

---

### Example 4: Student Tries to Delete Assessment

**Request**:

```bash
DELETE /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <student_token>
```

**Response** (403 Forbidden):

```json
{
  "success": false,
  "statusCode": 403,
  "message": "Students are not allowed to delete assessments. Only administrators and members can delete assessments."
}
```

---

### Example 5: Delete Already Deleted Assessment

**Request**:

```bash
DELETE /api/v1/assessments/550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <admin_token>
```

**Response** (400 Bad Request):

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Assessment has already been deleted"
}
```

---

### Example 6: Invalid UUID Format

**Request**:

```bash
DELETE /api/v1/assessments/invalid-uuid
Authorization: Bearer <admin_token>
```

**Response** (400 Bad Request):

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid assessment ID format. Must be a valid UUID."
}
```

---

### Example 7: Assessment Not Found

**Request**:

```bash
DELETE /api/v1/assessments/999e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <admin_token>
```

**Response** (404 Not Found):

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Assessment with ID 999e8400-e29b-41d4-a716-446655440000 not found"
}
```

---

## Implementation Details

### Soft Delete Mechanism

The API uses **soft delete** instead of physical deletion:

1. **Preservation**: Assessment data remains in database
2. **Timestamp**: `deletedAt` field is set to current timestamp
3. **Exclusion**: Soft-deleted assessments are excluded from normal queries
4. **Audit Trail**: Full history maintained for compliance and audit

### Transaction Flow

```
1. Validate Request
   ├─→ Check UUID format
   ├─→ Verify JWT token
   └─→ Validate user role

2. Database Transaction Begins
   ├─→ Find assessment (with soft-deleted check)
   ├─→ Verify assessment exists
   ├─→ Check if already deleted
   └─→ Validate user permissions

3. Execute Soft Delete
   ├─→ Set deletedAt timestamp
   ├─→ Save to database
   └─→ Fetch updated record

4. Transaction Commits

5. Post-Transaction Operations
   ├─→ Invalidate organization cache
   ├─→ Log success
   └─→ Return response
```

### Cache Invalidation

After successful deletion, the following cache patterns are invalidated:

```typescript
const patterns = [
  `organization:${organizationId}:assessments:*`,
  `organization:${organizationId}:assessment:*`,
  `user:*:organization:${organizationId}:assessments`,
  `assessments:list:*`,
];
```

This ensures that:

- Organization assessment lists are refreshed
- Individual assessment caches are cleared
- User-specific assessment lists are updated

### Database Operations

```sql
-- Soft delete operation (TypeORM)
UPDATE assessment
SET deleted_at = CURRENT_TIMESTAMP
WHERE id = $1 AND deleted_at IS NULL;

-- Query to fetch soft-deleted assessment
SELECT id, title, deleted_at
FROM assessment
WHERE id = $1;
```

### Logging

The implementation provides comprehensive logging:

```typescript
// Info level logs
this.logger.log(`[DELETE /:id] User ${userId} deleting assessment ${id}`);
this.logger.log(`[deleteAssessment] Assessment ${id} deleted successfully`);

// Debug level logs
this.logger.debug(`[validateDeletePermission] Checking permissions`);

// Warning level logs
this.logger.warn(`[DELETE /:id] Invalid assessment ID format: ${id}`);
this.logger.warn(`[deleteAssessment] Assessment already deleted`);

// Error level logs
this.logger.error(`[DELETE /:id] Failed to delete: ${error.message}`);
```

---

## Testing

### Manual Testing with cURL

#### Test 1: Successful Deletion (Admin)

```bash
# Admin deletes any assessment
curl -X DELETE \
  'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_ADMIN_TOKEN' \
  -v

# Expected: 200 OK with deletion details
```

#### Test 2: Successful Deletion (Member - Own Assessment)

```bash
# Member deletes their own assessment
curl -X DELETE \
  'http://localhost:3000/api/v1/assessments/789e4567-e89b-12d3-a456-426614174111' \
  -H 'Authorization: Bearer YOUR_MEMBER_TOKEN' \
  -v

# Expected: 200 OK with deletion details
```

#### Test 3: Forbidden (Member - Others' Assessment)

```bash
# Member tries to delete another member's assessment
curl -X DELETE \
  'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_MEMBER_TOKEN' \
  -v

# Expected: 403 Forbidden
```

#### Test 4: Forbidden (Student Role)

```bash
# Student tries to delete assessment
curl -X DELETE \
  'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_STUDENT_TOKEN' \
  -v

# Expected: 403 Forbidden
```

#### Test 5: Already Deleted

```bash
# Try to delete the same assessment twice
curl -X DELETE \
  'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_ADMIN_TOKEN' \
  -v

# Run twice - second time should return 400 Bad Request
```

#### Test 6: Invalid UUID

```bash
# Delete with invalid UUID format
curl -X DELETE \
  'http://localhost:3000/api/v1/assessments/invalid-uuid' \
  -H 'Authorization: Bearer YOUR_ADMIN_TOKEN' \
  -v

# Expected: 400 Bad Request
```

#### Test 7: Not Found

```bash
# Delete non-existent assessment
curl -X DELETE \
  'http://localhost:3000/api/v1/assessments/999e8400-e29b-41d4-a716-446655440000' \
  -H 'Authorization: Bearer YOUR_ADMIN_TOKEN' \
  -v

# Expected: 404 Not Found
```

#### Test 8: Rate Limiting

```bash
# Make 11 requests rapidly
for i in {1..11}; do
  curl -X DELETE \
    'http://localhost:3000/api/v1/assessments/550e8400-e29b-41d4-a716-446655440000' \
    -H 'Authorization: Bearer YOUR_ADMIN_TOKEN' \
    -v
done

# Expected: 11th request returns 429 Too Many Requests
```

### Automated Testing

#### Unit Test Example

```typescript
describe('AssessmentController - DELETE', () => {
  describe('deleteAssessment', () => {
    it('should successfully delete assessment as admin', async () => {
      // Arrange
      const mockUser = { sub: 'admin-id', role: 'admin' };
      const mockId = '550e8400-e29b-41d4-a716-446655440000';
      const mockResult = {
        id: mockId,
        title: 'Test Assessment',
        deletedAt: new Date(),
      };

      jest.spyOn(assessmentService, 'deleteAssessment').mockResolvedValue(mockResult);

      // Act
      const result = await controller.deleteAssessment(mockId, mockUser);

      // Assert
      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(200);
      expect(result.data.id).toBe(mockId);
      expect(result.data.deletedAt).toBeDefined();
    });

    it('should throw 403 when member tries to delete others assessment', async () => {
      // Arrange
      const mockUser = { sub: 'member-id', role: 'member' };
      const mockId = '550e8400-e29b-41d4-a716-446655440000';

      jest
        .spyOn(assessmentService, 'deleteAssessment')
        .mockRejectedValue(new ForbiddenException('No permission'));

      // Act & Assert
      await expect(controller.deleteAssessment(mockId, mockUser)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw 400 when assessment already deleted', async () => {
      // Arrange
      const mockUser = { sub: 'admin-id', role: 'admin' };
      const mockId = '550e8400-e29b-41d4-a716-446655440000';

      jest
        .spyOn(assessmentService, 'deleteAssessment')
        .mockRejectedValue(new BadRequestException('Already deleted'));

      // Act & Assert
      await expect(controller.deleteAssessment(mockId, mockUser)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw 404 when assessment not found', async () => {
      // Arrange
      const mockUser = { sub: 'admin-id', role: 'admin' };
      const mockId = '999e8400-e29b-41d4-a716-446655440000';

      jest
        .spyOn(assessmentService, 'deleteAssessment')
        .mockRejectedValue(new NotFoundException('Not found'));

      // Act & Assert
      await expect(controller.deleteAssessment(mockId, mockUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
```

#### Integration Test Example

```typescript
describe('Assessment DELETE API (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let memberToken: string;
  let assessmentId: string;

  beforeAll(async () => {
    // Setup test app and tokens
    // Create test assessment
  });

  afterAll(async () => {
    await app.close();
  });

  it('/api/v1/assessments/:id (DELETE) - Admin success', () => {
    return request(app.getHttpServer())
      .delete(`/api/v1/assessments/${assessmentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.data.id).toBe(assessmentId);
        expect(res.body.data.deletedAt).toBeDefined();
      });
  });

  it('/api/v1/assessments/:id (DELETE) - Member forbidden', () => {
    return request(app.getHttpServer())
      .delete(`/api/v1/assessments/${assessmentId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(403);
  });

  it('/api/v1/assessments/:id (DELETE) - Already deleted', () => {
    return request(app.getHttpServer())
      .delete(`/api/v1/assessments/${assessmentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });
});
```

---

## Best Practices

### For API Consumers

1. **Error Handling**: Always implement proper error handling
2. **Rate Limiting**: Respect rate limits and implement backoff strategies
3. **Validation**: Validate UUID format before making requests
4. **Authentication**: Store and refresh JWT tokens securely
5. **Confirmation**: Implement user confirmation before deletion
6. **Feedback**: Provide clear user feedback on success/failure

### For Developers

1. **Soft Delete**: Always use soft delete for audit trail
2. **Transactions**: Wrap deletion operations in transactions
3. **Logging**: Log all deletion operations with context
4. **Cache**: Invalidate affected caches after deletion
5. **Authorization**: Always validate user permissions
6. **Testing**: Maintain comprehensive test coverage

---

## Related Endpoints

- **GET /api/v1/assessments** - List all assessments
- **GET /api/v1/assessments/:id** - Get single assessment
- **POST /api/v1/assessments** - Create new assessment
- **PATCH /api/v1/assessments/:id** - Update assessment

---

## Support

For issues, questions, or feature requests:

- Create an issue in the repository
- Contact the development team
- Check the API documentation portal

---

## Changelog

### Version 1.0.0 (2024-01-15)

- ✨ Initial implementation of DELETE assessment endpoint
- ✅ Soft delete functionality
- ✅ Role-based authorization
- ✅ Comprehensive error handling
- ✅ Rate limiting
- ✅ Cache invalidation
- ✅ Full audit trail support
