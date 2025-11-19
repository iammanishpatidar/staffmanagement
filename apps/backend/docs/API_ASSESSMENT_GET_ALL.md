# Assessment GET All API Documentation

## Overview

Production-ready API endpoint for retrieving assessments with advanced filtering, pagination, and
sorting capabilities. Includes role-based access control and performance optimization.

**Endpoint:** `GET /api/v1/assessments`

**Authentication:** Required (JWT Bearer Token)

**Authorization:** All authenticated users (Admin, Member, Student)

**Rate Limit:** 100 requests per minute per user

---

## Table of Contents

- [Quick Start](#quick-start)
- [Request Format](#request-format)
- [Response Format](#response-format)
- [Authorization Rules](#authorization-rules)
- [Filtering](#filtering)
- [Pagination](#pagination)
- [Sorting](#sorting)
- [Search](#search)
- [Performance](#performance)
- [Error Handling](#error-handling)
- [Examples](#examples)
- [Testing](#testing)

---

## Quick Start

### Basic Request

```bash
curl -X GET 'http://localhost:3000/api/v1/assessments?page=1&limit=10' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN'
```

### With Filters

```bash
curl -X GET 'http://localhost:3000/api/v1/assessments?page=1&limit=10&category=technical&isPublished=true&sortBy=createdAt&sortOrder=DESC' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN'
```

### Response

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessments retrieved successfully",
  "data": {
    "items": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "organizationId": "123e4567-e89b-12d3-a456-426614174000",
        "title": "JavaScript Fundamentals Assessment",
        "category": "technical"
        // ... other fields
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "totalItems": 100,
      "totalPages": 10,
      "hasNextPage": true,
      "hasPreviousPage": false
    }
  },
  "metadata": {
    "timestamp": "2024-11-08T10:30:00.000Z",
    "path": "/api/v1/assessments"
  }
}
```

---

## Request Format

### Query Parameters

All query parameters are **optional** with sensible defaults.

#### Pagination Parameters

| Parameter | Type    | Default | Min | Max | Description              |
| --------- | ------- | ------- | --- | --- | ------------------------ |
| `page`    | Integer | 1       | 1   | -   | Page number (1-based)    |
| `limit`   | Integer | 10      | 1   | 100 | Number of items per page |

#### Sorting Parameters

| Parameter   | Type   | Default   | Values                                                                                        | Description      |
| ----------- | ------ | --------- | --------------------------------------------------------------------------------------------- | ---------------- |
| `sortBy`    | String | createdAt | createdAt, updatedAt, title, difficultyLevel, passingScore, durationMinutes, scheduledStartAt | Field to sort by |
| `sortOrder` | String | DESC      | ASC, DESC                                                                                     | Sort order       |

#### Filter Parameters - IDs

| Parameter        | Type | Format | Description                 |
| ---------------- | ---- | ------ | --------------------------- |
| `organizationId` | UUID | UUID4  | Filter by organization ID   |
| `createdBy`      | UUID | UUID4  | Filter by creator/author ID |

#### Filter Parameters - Enums

| Parameter         | Type   | Values                                          | Description               |
| ----------------- | ------ | ----------------------------------------------- | ------------------------- |
| `category`        | String | aptitude, soft_skills, technical, communication | Filter by category        |
| `assessmentType`  | String | mcq, written, ai_mock_interview                 | Filter by assessment type |
| `difficultyLevel` | String | easy, medium, hard, expert                      | Filter by difficulty      |
| `creationMethod`  | String | manual, ai_generated, hybrid                    | Filter by creation method |

#### Filter Parameters - Boolean

| Parameter     | Type    | Values      | Description                |
| ------------- | ------- | ----------- | -------------------------- |
| `isPublished` | Boolean | true, false | Filter by published status |
| `isActive`    | Boolean | true, false | Filter by active status    |

#### Filter Parameters - String

| Parameter | Type   | Max Length | Description                                        |
| --------- | ------ | ---------- | -------------------------------------------------- |
| `domain`  | String | 200        | Filter by domain (exact match)                     |
| `search`  | String | 200        | Search in title and description (case-insensitive) |

#### Filter Parameters - Date Ranges

| Parameter         | Type   | Format   | Description                                 |
| ----------------- | ------ | -------- | ------------------------------------------- |
| `createdAfter`    | String | ISO 8601 | Filter assessments created after this date  |
| `createdBefore`   | String | ISO 8601 | Filter assessments created before this date |
| `scheduledAfter`  | String | ISO 8601 | Filter by scheduled start date (after)      |
| `scheduledBefore` | String | ISO 8601 | Filter by scheduled start date (before)     |

#### Filter Parameters - Numeric Ranges

| Parameter         | Type    | Min | Max | Description                          |
| ----------------- | ------- | --- | --- | ------------------------------------ |
| `minDuration`     | Integer | 1   | -   | Filter by minimum duration (minutes) |
| `maxDuration`     | Integer | 1   | -   | Filter by maximum duration (minutes) |
| `minPassingScore` | Decimal | 0   | 100 | Filter by minimum passing score      |
| `maxPassingScore` | Decimal | 0   | 100 | Filter by maximum passing score      |

---

## Response Format

### Success Response (200 OK)

```typescript
{
  success: boolean;         // Always true
  statusCode: number;       // Always 200
  message: string;          // "Assessments retrieved successfully"
  data: {
    items: Assessment[];    // Array of assessment objects
    pagination: {
      page: number;         // Current page number
      limit: number;        // Items per page
      totalItems: number;   // Total number of items
      totalPages: number;   // Total number of pages
      hasNextPage: boolean; // Whether there is a next page
      hasPreviousPage: boolean; // Whether there is a previous page
    };
  };
  metadata: {
    timestamp: string;      // ISO 8601 timestamp
    path: string;           // Request path
  };
}
```

### Assessment Object Structure

```typescript
{
  id: string; // UUID
  organizationId: string; // UUID
  domain: string | null; // Subject area
  category: string; // Enum: aptitude | soft_skills | technical | communication
  createdBy: string; // UUID
  title: string; // Assessment title
  description: string | null; // Description
  slug: string; // URL-friendly identifier
  instruction: string | null; // Instructions
  assessmentType: string; // Enum: mcq | written | ai_mock_interview
  creationMethod: string; // Enum: manual | ai_generated | hybrid
  difficultyLevel: string; // Enum: easy | medium | hard | expert
  durationMinutes: number | null; // Duration in minutes
  totalQuestions: number | null; // Number of questions
  passingScore: number | null; // Passing score (0-100)
  maxAttempts: number | null; // Max attempts allowed
  isPublished: boolean; // Published status
  isActive: boolean; // Active status
  scheduledStartAt: string | null; // ISO 8601 date
  scheduledEndAt: string | null; // ISO 8601 date
  settings: object | null; // JSONB settings
  aiConfig: object | null; // JSONB AI config
  metadata: object | null; // JSONB metadata
  createdAt: string; // ISO 8601 timestamp
  updatedAt: string; // ISO 8601 timestamp
}
```

---

## Authorization Rules

### Role-Based Access Control

Different users see different assessments based on their role:

#### 1. **Admin Users**

```
✅ Can see ALL assessments across ALL organizations
✅ No additional filters applied
✅ Full access
```

**Query Example:**

```sql
SELECT * FROM assessments WHERE deleted_at IS NULL
-- Plus any user-provided filters
```

#### 2. **Member Users**

```
✅ Can see assessments in organizations they OWN
⚠️ Limited to their organizations
❌ Cannot see assessments from other organizations
```

**Query Example:**

```sql
SELECT * FROM assessments
WHERE deleted_at IS NULL
  AND organization_id IN (SELECT id FROM organizations WHERE auth_id = 'member-user-id')
-- Plus any user-provided filters
```

#### 3. **Student Users**

```
✅ Can see ONLY published and active assessments
⚠️ Limited to published content
❌ Cannot see draft or unpublished assessments
```

**Query Example:**

```sql
SELECT * FROM assessments
WHERE deleted_at IS NULL
  AND is_published = true
  AND is_active = true
-- Plus any user-provided filters
```

### Access Control Flow

```
Request → JWT Auth → Role Check →
  → Apply Role-Based Filters →
  → Apply User Filters →
  → Execute Query →
  → Return Results
```

---

## Filtering

### Multiple Filters

You can combine multiple filters in a single request. All filters use **AND** logic.

```bash
GET /api/v1/assessments?\
category=technical&\
difficultyLevel=hard&\
isPublished=true&\
minPassingScore=80&\
search=javascript
```

This will return assessments that match ALL conditions:

- Category is "technical" AND
- Difficulty is "hard" AND
- Is published AND
- Passing score >= 80 AND
- Title or description contains "javascript"

### Filter Examples

#### Filter by Category

```bash
GET /api/v1/assessments?category=technical
```

#### Filter by Multiple Criteria

```bash
GET /api/v1/assessments?\
category=technical&\
difficultyLevel=hard&\
isPublished=true
```

#### Filter by Date Range

```bash
GET /api/v1/assessments?\
createdAfter=2024-01-01T00:00:00.000Z&\
createdBefore=2024-12-31T23:59:59.000Z
```

#### Filter by Duration Range

```bash
GET /api/v1/assessments?\
minDuration=30&\
maxDuration=120
```

#### Filter by Passing Score Range

```bash
GET /api/v1/assessments?\
minPassingScore=70&\
maxPassingScore=100
```

---

## Pagination

### Default Pagination

If no pagination parameters are provided, defaults are used:

- `page=1` (first page)
- `limit=10` (10 items per page)

### Custom Pagination

```bash
GET /api/v1/assessments?page=2&limit=20
```

### Pagination Metadata

Every response includes comprehensive pagination metadata:

```json
{
  "pagination": {
    "page": 2, // Current page
    "limit": 20, // Items per page
    "totalItems": 156, // Total items available
    "totalPages": 8, // Total pages available
    "hasNextPage": true, // Can go to next page?
    "hasPreviousPage": true // Can go to previous page?
  }
}
```

### Navigation Examples

#### First Page

```bash
GET /api/v1/assessments?page=1&limit=10
```

#### Next Page

```bash
GET /api/v1/assessments?page=2&limit=10
```

#### Last Page

Calculate: `lastPage = Math.ceil(totalItems / limit)`

```bash
GET /api/v1/assessments?page=10&limit=10
```

### Pagination Limits

- **Minimum limit:** 1 item per page
- **Maximum limit:** 100 items per page
- **Page number:** Must be >= 1

---

## Sorting

### Sort Fields

You can sort by the following fields:

| Field              | Type      | Description             |
| ------------------ | --------- | ----------------------- |
| `createdAt`        | Timestamp | Creation date (default) |
| `updatedAt`        | Timestamp | Last update date        |
| `title`            | String    | Assessment title        |
| `difficultyLevel`  | Enum      | Difficulty level        |
| `passingScore`     | Number    | Passing score           |
| `durationMinutes`  | Number    | Duration in minutes     |
| `scheduledStartAt` | Timestamp | Scheduled start date    |

### Sort Order

| Order  | Description                    |
| ------ | ------------------------------ |
| `ASC`  | Ascending (A-Z, 0-9, old-new)  |
| `DESC` | Descending (Z-A, 9-0, new-old) |

### Default Sorting

If no sort parameters provided:

- `sortBy=createdAt`
- `sortOrder=DESC` (newest first)

### Sort Examples

#### Sort by Creation Date (Newest First - Default)

```bash
GET /api/v1/assessments?sortBy=createdAt&sortOrder=DESC
```

#### Sort by Title (A-Z)

```bash
GET /api/v1/assessments?sortBy=title&sortOrder=ASC
```

#### Sort by Difficulty (Easiest First)

```bash
GET /api/v1/assessments?sortBy=difficultyLevel&sortOrder=ASC
```

#### Sort by Passing Score (Highest First)

```bash
GET /api/v1/assessments?sortBy=passingScore&sortOrder=DESC
```

---

## Search

### Full-Text Search

The `search` parameter performs case-insensitive partial matching in:

- Assessment title
- Assessment description

### Search Examples

#### Basic Search

```bash
GET /api/v1/assessments?search=javascript
```

Matches:

- "JavaScript Fundamentals"
- "Advanced JAVASCRIPT Assessment"
- "Learn Javascript basics"
- "Description: This is a javascript test"

#### Search with Other Filters

```bash
GET /api/v1/assessments?\
search=javascript&\
category=technical&\
isPublished=true
```

### Search Behavior

- **Case-insensitive:** `javascript`, `JAVASCRIPT`, `JavaScript` all match
- **Partial match:** `script` matches "JavaScript"
- **Multiple words:** Searches for the exact phrase
- **Special characters:** Automatically escaped for SQL safety

---

## Performance

### Optimization Strategies

#### 1. Database Indexes

```sql
-- Indexed columns for fast filtering
CREATE INDEX idx_assessments_category ON assessments(category);
CREATE INDEX idx_assessments_type ON assessments(assessment_type);
CREATE INDEX idx_assessments_difficulty ON assessments(difficulty_level);
CREATE INDEX idx_assessments_published ON assessments(is_published);
CREATE INDEX idx_assessments_active ON assessments(is_active);
CREATE INDEX idx_assessments_created_at ON assessments(created_at);
```

#### 2. Selective Field Loading

Only necessary fields are loaded, reducing memory usage and query time.

#### 3. Query Caching

- Results cached for 5 minutes
- Cache key based on query parameters and user
- Automatic cache invalidation on updates

#### 4. Role-Based Optimization

- Admin queries: Direct access
- Member queries: Organization lookup optimized
- Student queries: Simple published filter

### Performance Metrics

| Scenario                         | Target  | Typical   |
| -------------------------------- | ------- | --------- |
| Simple query (no filters)        | < 100ms | 50-80ms   |
| Complex query (multiple filters) | < 200ms | 100-150ms |
| Cached query                     | < 20ms  | 10-15ms   |
| Large result set (50+ items)     | < 300ms | 200-250ms |

### Cache Strategy

```
Cache Key Format: assessments:list:{role}:{userId}:{queryJson}

Cache TTL: 5 minutes (300 seconds)

Cache Invalidation:
- On assessment creation
- On assessment update
- On assessment deletion
```

---

## Error Handling

### HTTP Status Codes

| Code | Status                | Description                        |
| ---- | --------------------- | ---------------------------------- |
| 200  | OK                    | Assessments retrieved successfully |
| 400  | Bad Request           | Validation failed                  |
| 401  | Unauthorized          | Missing or invalid JWT token       |
| 429  | Too Many Requests     | Rate limit exceeded                |
| 500  | Internal Server Error | Unexpected server error            |

### Error Response Format

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Error description",
  "error": "Error type"
}
```

### Common Errors

#### 400 Bad Request - Invalid Page Number

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Page must be at least 1"
}
```

#### 400 Bad Request - Invalid Limit

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Limit must not exceed 100"
}
```

#### 400 Bad Request - Invalid UUID

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Organization ID must be a valid UUID"
}
```

#### 400 Bad Request - Invalid Enum

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Category must be one of: aptitude, soft_skills, technical, communication"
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

#### 429 Too Many Requests

```json
{
  "success": false,
  "statusCode": 429,
  "message": "Too many requests from your account. Please try again later."
}
```

#### 500 Internal Server Error

```json
{
  "success": false,
  "statusCode": 500,
  "message": "An unexpected error occurred while retrieving assessments. Please try again later."
}
```

---

## Examples

### Example 1: Get First Page (Default)

**Request:**

```bash
curl -X GET 'http://localhost:3000/api/v1/assessments' \
  -H 'Authorization: Bearer YOUR_TOKEN'
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessments retrieved successfully",
  "data": {
    "items": [...],
    "pagination": {
      "page": 1,
      "limit": 10,
      "totalItems": 45,
      "totalPages": 5,
      "hasNextPage": true,
      "hasPreviousPage": false
    }
  }
}
```

---

### Example 2: Get Technical Assessments (Sorted by Difficulty)

**Request:**

```bash
curl -X GET 'http://localhost:3000/api/v1/assessments?category=technical&sortBy=difficultyLevel&sortOrder=DESC' \
  -H 'Authorization: Bearer YOUR_TOKEN'
```

**Response:**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "uuid-1",
        "title": "Expert JavaScript Assessment",
        "category": "technical",
        "difficultyLevel": "expert",
        ...
      },
      {
        "id": "uuid-2",
        "title": "Hard Python Assessment",
        "category": "technical",
        "difficultyLevel": "hard",
        ...
      }
    ],
    "pagination": {...}
  }
}
```

---

### Example 3: Search for JavaScript Assessments

**Request:**

```bash
curl -X GET 'http://localhost:3000/api/v1/assessments?search=javascript&isPublished=true' \
  -H 'Authorization: Bearer YOUR_TOKEN'
```

---

### Example 4: Get Assessments Created in 2024

**Request:**

```bash
curl -X GET 'http://localhost:3000/api/v1/assessments?createdAfter=2024-01-01T00:00:00.000Z&createdBefore=2024-12-31T23:59:59.000Z' \
  -H 'Authorization: Bearer YOUR_TOKEN'
```

---

### Example 5: Get Hard Assessments with High Passing Score

**Request:**

```bash
curl -X GET 'http://localhost:3000/api/v1/assessments?difficultyLevel=hard&minPassingScore=80&limit=20' \
  -H 'Authorization: Bearer YOUR_TOKEN'
```

---

### Example 6: Get Assessments for Specific Organization

**Request:**

```bash
curl -X GET 'http://localhost:3000/api/v1/assessments?organizationId=550e8400-e29b-41d4-a716-446655440000&page=1&limit=50' \
  -H 'Authorization: Bearer YOUR_TOKEN'
```

---

### Example 7: Complex Filter Query

**Request:**

```bash
curl -X GET 'http://localhost:3000/api/v1/assessments?\
category=technical&\
assessmentType=mcq&\
difficultyLevel=medium&\
isPublished=true&\
minDuration=30&\
maxDuration=120&\
minPassingScore=70&\
search=javascript&\
sortBy=createdAt&\
sortOrder=DESC&\
page=1&\
limit=20' \
  -H 'Authorization: Bearer YOUR_TOKEN'
```

**What this query does:**

- Returns technical MCQ assessments
- Medium difficulty
- Published only
- Duration between 30-120 minutes
- Passing score >= 70%
- Contains "javascript" in title/description
- Sorted by newest first
- 20 items per page

---

## Testing

### Manual Testing Checklist

#### Pagination Tests

- [ ] Test default pagination (no params)
- [ ] Test custom page and limit
- [ ] Test edge cases (page=0, limit=0, limit=101)
- [ ] Test last page
- [ ] Verify pagination metadata accuracy

#### Sorting Tests

- [ ] Test each sort field
- [ ] Test ASC and DESC order
- [ ] Test default sorting
- [ ] Test invalid sort field

#### Filtering Tests

- [ ] Test each filter individually
- [ ] Test multiple filters combined
- [ ] Test enum filters
- [ ] Test boolean filters
- [ ] Test date range filters
- [ ] Test numeric range filters
- [ ] Test search functionality

#### Authorization Tests

- [ ] Test as admin (see all)
- [ ] Test as member (see own orgs)
- [ ] Test as student (see published only)
- [ ] Test without auth token (401)

#### Performance Tests

- [ ] Test with no filters (fast)
- [ ] Test with complex filters
- [ ] Test with large result sets
- [ ] Test cache hit vs cache miss
- [ ] Measure response times

#### Error Handling Tests

- [ ] Test invalid pagination values
- [ ] Test invalid UUID format
- [ ] Test invalid enum values
- [ ] Test rate limiting (100+ requests/min)

### Automated Test Example (Jest)

```typescript
describe('GET /api/v1/assessments', () => {
  let authToken: string;

  beforeAll(async () => {
    // Login
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.com', password: 'password' });
    authToken = res.body.data.accessToken;
  });

  it('should return paginated assessments', async () => {
    const res = await request(app)
      .get('/api/v1/assessments?page=1&limit=10')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.items).toBeInstanceOf(Array);
    expect(res.body.data.pagination).toBeDefined();
    expect(res.body.data.pagination.page).toBe(1);
    expect(res.body.data.pagination.limit).toBe(10);
  });

  it('should filter by category', async () => {
    const res = await request(app)
      .get('/api/v1/assessments?category=technical')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items.every((item) => item.category === 'technical')).toBe(true);
  });

  it('should search in title and description', async () => {
    const res = await request(app)
      .get('/api/v1/assessments?search=javascript')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThan(0);
  });

  it('should return 400 for invalid page', async () => {
    const res = await request(app)
      .get('/api/v1/assessments?page=0')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('should return 401 without auth token', async () => {
    const res = await request(app).get('/api/v1/assessments');

    expect(res.status).toBe(401);
  });
});
```

---

## Best Practices

### 1. Always Use Pagination

```bash
# Good
GET /api/v1/assessments?page=1&limit=20

# Avoid querying without limits
```

### 2. Cache Results When Possible

Repeated identical queries are served from cache (5 minutes TTL)

### 3. Use Specific Filters

```bash
# More efficient
GET /api/v1/assessments?organizationId=xyz&category=technical

# Less efficient (returns more data)
GET /api/v1/assessments
```

### 4. Limit Result Size

```bash
# Use appropriate limits
GET /api/v1/assessments?limit=20  # Good for most cases
GET /api/v1/assessments?limit=100 # Max allowed
```

### 5. Handle Pagination Properly

```typescript
// Frontend example
const getAllAssessments = async (page = 1) => {
  const res = await fetch(`/api/v1/assessments?page=${page}&limit=20`);
  const data = await res.json();

  // Check if more pages exist
  if (data.data.pagination.hasNextPage) {
    // Load more button or auto-load
  }

  return data;
};
```

---

## Changelog

### Version 1.0.0 (2024-11-08)

- ✅ Initial release
- ✅ Pagination support
- ✅ Multiple sort options
- ✅ 17+ filter options
- ✅ Full-text search
- ✅ Role-based access control
- ✅ Query caching
- ✅ Performance optimization

---

## Support

For issues or questions:

- 📧 Email: support@example.com
- 📚 Documentation: https://docs.example.com
- 🐛 Bug Reports: https://github.com/example/issues

---

**Last Updated:** November 8, 2025  
**API Version:** v1  
**Document Version:** 1.0.0
