# SuperAdmin API - Professional Administration Panel

> **Status**: ✅ Production-Ready with Advanced User Management

A professional NestJS-based SuperAdmin API for platform administration and user management.

---

## 🎯 Features

### User Management

- ✅ **Advanced User Listing** - 12+ filter options
- ✅ **Pagination** - Efficient page-based navigation
- ✅ **Sorting** - Multiple fields with ASC/DESC
- ✅ **Global Search** - Multi-field search
- ✅ **Data Enrichment** - Profiles, organizations, sessions
- ✅ **Query Optimization** - Batch loading, proper indexing

### Security

- ✅ JWT Authentication (Passport) - Active
- ✅ Role-based access control - Active
- ✅ Admin-only endpoints - Enforced
- ✅ Input validation (class-validator)
- ✅ Request logging
- ✅ Error handling

### Developer Experience

- ✅ Swagger/OpenAPI documentation
- ✅ TypeScript strict mode
- ✅ Comprehensive examples
- ✅ Production-ready code quality

---

## 🚀 Getting Started

### Prerequisites

- Node.js >= 20.x
- pnpm >= 9.7.0
- PostgreSQL 16+
- Backend app running (for shared .env)

### Installation

```bash
# From root
pnpm install

# Navigate to superadmin
cd apps/superadmin
```

### Environment Setup

The superadmin uses the same `.env` as the backend app (symlinked):

```bash
# .env is already symlinked to ../backend/.env
ls -la .env
# Output: .env -> ../backend/.env
```

### Run the Application

```bash
# Development mode
pnpm dev

# Production build
pnpm build
pnpm start
```

---

## 📡 API Endpoints

### Health & Info

```
GET  /api/v1          - Welcome message
GET  /api/v1/health   - Health check
```

### User Management

```
GET  /api/v1/admin/users  - List all users (with filters)
```

### Future Endpoints (Ready to Add)

```
GET    /api/v1/admin/users/:id         - Get user details
PATCH  /api/v1/admin/users/:id         - Update user
DELETE /api/v1/admin/users/:id         - Delete user
POST   /api/v1/admin/users/:id/ban     - Ban user
POST   /api/v1/admin/users/:id/unban   - Unban user
GET    /api/v1/admin/organizations     - List organizations
GET    /api/v1/admin/analytics         - Platform analytics
```

---

## 🔑 Authentication

### Get Admin Token

```bash
# Login as superadmin (created via seeder)
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "superadmin@sai.com",
    "password": "SuperAdmin@123"
  }'

# Extract token from response
{
  "data": {
    "accessToken": "eyJhbGci..." # ← Use this
  }
}
```

### Use Token in Requests

```bash
curl -X GET 'http://localhost:5000/api/v1/admin/users' \
  -H 'Authorization: Bearer YOUR_ACCESS_TOKEN'
```

---

## 📖 User Management API

See [ADMIN_USERS_API.md](./ADMIN_USERS_API.md) for complete documentation.

### Quick Examples

```bash
# List all users (paginated)
GET /api/v1/admin/users?page=1&limit=20

# Filter by role
GET /api/v1/admin/users?role=student

# Filter verified users
GET /api/v1/admin/users?isVerified=true

# Search users
GET /api/v1/admin/users?search=john

# OAuth users only
GET /api/v1/admin/users?oauthProvider=google

# Recent signups
GET /api/v1/admin/users?createdAfter=2024-10-01&sortBy=createdAt

# Combined filters
GET /api/v1/admin/users?role=student&isVerified=true&page=2&limit=50
```

---

## 🏗️ Project Structure

```
apps/superadmin/src/
├── common/                          # Shared utilities
│   ├── decorators/                 # Custom decorators
│   │   ├── current-user.decorator.ts
│   │   ├── roles.decorator.ts
│   │   └── index.ts
│   ├── guards/                     # Auth guards
│   │   ├── jwt-auth.guard.ts
│   │   ├── roles.guard.ts
│   │   └── index.ts
│   ├── strategies/                 # Passport strategies
│   │   └── jwt.strategy.ts
│   └── index.ts
│
├── modules/                         # Feature modules
│   ├── users/                      # User management
│   │   ├── dto/
│   │   │   ├── list-users.dto.ts  # Advanced DTOs
│   │   │   └── index.ts
│   │   ├── users.controller.ts     # HTTP endpoints
│   │   ├── users.service.ts        # Business logic
│   │   └── users.module.ts         # Module config
│   └── index.ts
│
├── config/                          # Configuration
├── app.module.ts                   # Root module
├── app.controller.ts               # Root controller
├── app.service.ts                  # Root service
└── main.ts                         # Entry point
```

---

## 🛠️ Available Scripts

```bash
pnpm dev              # Start in watch mode
pnpm build            # Build for production
pnpm start            # Start production server
pnpm test             # Run unit tests
pnpm test:e2e         # Run E2E tests
pnpm lint             # Lint code
pnpm seed:superadmin  # Create SuperAdmin user
```

---

## 📊 API Documentation

### Swagger UI

Access interactive API documentation at:

```
http://localhost:5000/api/docs
```

Features:

- ✅ Try it out functionality
- ✅ Example requests & responses
- ✅ Parameter descriptions
- ✅ Schema definitions
- ✅ Authentication setup
- ✅ Response examples

### OpenAPI Specification

Download OpenAPI spec:

```
http://localhost:5000/api/docs-json
```

---

## 🔐 Security

### Authentication Flow

1. User logs in via Backend API (port 4000)
2. Receives JWT access token
3. Uses token with SuperAdmin API (port 5000)
4. Token validated via JwtStrategy
5. User role checked via RolesGuard

### Guards Implemented

- **JwtAuthGuard** - Validates JWT token
- **RolesGuard** - Checks user roles

### Decorators

- **@CurrentUser()** - Extract current user
- **@Roles(...)** - Require specific roles

---

## 🎯 Code Quality

### Senior-Level Features

1. **SOLID Principles**
   - Single Responsibility
   - Open/Closed
   - Dependency Inversion

2. **Design Patterns**
   - Repository Pattern
   - Query Builder Pattern
   - Decorator Pattern
   - Strategy Pattern (Passport)

3. **Best Practices**
   - Separation of concerns
   - DRY (Don't Repeat Yourself)
   - KISS (Keep It Simple)
   - Clean Code principles

4. **Performance**
   - Optimized queries
   - Batch loading
   - Efficient pagination
   - Proper indexing

5. **Maintainability**
   - Clear structure
   - Comprehensive comments
   - Type safety
   - Error handling

---

## 🧪 Testing

### Unit Tests (Example)

```typescript
import { Test } from '@nestjs/testing';
import { UsersService } from './users.service';

describe('UsersService', () => {
  it('should list users with pagination', async () => {
    const result = await service.listUsers({ page: 1, limit: 10 });
    expect(result.users.length).toBeLessThanOrEqual(10);
  });
});
```

### E2E Tests (Example)

```typescript
import * as request from 'supertest';

describe('GET /admin/users', () => {
  it('should require authentication', () => {
    return request(app.getHttpServer()).get('/api/v1/admin/users').expect(401);
  });

  it('should list users with valid token', () => {
    return request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.users).toBeInstanceOf(Array);
        expect(res.body.pagination).toBeDefined();
      });
  });
});
```

---

## 📈 Monitoring

### Logs

All operations are logged with:

- Request parameters
- Execution time
- Results count
- Errors

Example:

```
[UsersController] [ListUsers] Request received with filters: {"page":1,"limit":20}
[UsersService] Listing users with filters: {"page":1,"limit":20}
[UsersService] Listed 20 users (total: 150) in 45ms
[UsersController] [ListUsers] Completed successfully in 47ms - Returned 20 users
```

---

## 🐳 Docker

Runs on port 5000 in Docker:

```yaml
superadmin:
  ports:
    - '5000:5000'
  environment:
    SUPERADMIN_PORT: 5000
```

---

## 📚 Additional Documentation

- [Admin Users API Guide](./ADMIN_USERS_API.md) - Complete API reference
- [Database Package](../../packages/database/README.md) - Shared entities
- [Root README](../../README.md) - Monorepo overview

---

## 🤝 Contributing

When adding new features:

1. Follow existing patterns
2. Add comprehensive DTOs
3. Include Swagger docs
4. Add logging
5. Handle errors
6. Write tests

---

## 📄 License

UNLICENSED - Private project

---

**Built with senior-level code quality using NestJS** 🚀
