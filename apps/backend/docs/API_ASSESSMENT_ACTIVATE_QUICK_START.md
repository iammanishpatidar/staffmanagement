# Activate Assessment API - Quick Start Guide

## 🚀 Endpoint

```
POST /api/v1/assessments/:id/activate
```

## ⚡ Quick Example

```bash
curl -X POST \
  'http://localhost:3000/api/v1/assessments/YOUR_ASSESSMENT_ID/activate' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN' \
  -H 'Content-Type: application/json'
```

## 📋 Requirements

- ✅ Valid JWT authentication token
- ✅ Admin or Member role (Students not allowed)
- ✅ Valid assessment UUID
- ✅ Assessment must not be already active

## ✨ What It Does

Sets the assessment's `isActive` flag to `true`, making it available for student attempts.

**Important:** Does NOT change the `isPublished` status.

## 📊 Response Format

**Success (200):**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Assessment activated successfully",
  "data": {
    "id": "assessment-uuid",
    "title": "Assessment Title",
    "isPublished": true,
    "isActive": true,
    "activatedAt": "2024-01-15T10:30:00.000Z",
    "statusMessage": "Assessment is now active and available for student attempts."
  }
}
```

## ❌ Common Errors

| Code | Reason            | Solution                     |
| ---- | ----------------- | ---------------------------- |
| 400  | Invalid UUID      | Check assessment ID format   |
| 401  | Not authenticated | Provide valid JWT token      |
| 403  | No permission     | Use admin/member account     |
| 404  | Not found         | Verify assessment exists     |
| 409  | Already active    | Assessment is already active |
| 429  | Rate limit        | Wait before retrying         |

## 🎯 Use Cases

1. **Re-activate** a deactivated assessment
2. **Test** unpublished assessments internally
3. **Schedule** activation for specific times
4. **Bulk activate** multiple assessments

## 🔒 Authorization

| Role    | Access     | Notes                       |
| ------- | ---------- | --------------------------- |
| Admin   | ✅ Full    | Can activate any assessment |
| Member  | ✅ Limited | Only org assessments        |
| Student | ❌ None    | Not allowed                 |

## 💡 Tips

- Rate limit: 10 requests per minute
- Response time: ~100-150ms
- Works on published & unpublished assessments
- Preserves all other assessment properties
- Invalidates relevant caches automatically

## 📚 Full Documentation

See `API_ASSESSMENT_ACTIVATE.md` for complete details.

## ✅ Status

**Production Ready** - Fully tested and documented
