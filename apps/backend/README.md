# Backend API - Professional Structure

> **Status**: ✅ Refactored and Production-Ready

A professional NestJS backend with feature-based modular architecture.

---

## 🏗️ Project Structure

```
src/
├── common/                        # Shared backend utilities
│   ├── decorators/               # Custom parameter decorators
│   │   ├── current-user.decorator.ts
│   │   └── index.ts
│   ├── filters/                  # Global exception filters
│   │   ├── exception.filter.ts
│   │   └── index.ts
│   ├── interceptors/             # Global interceptors
│   │   ├── response.interceptor.ts
│   │   └── index.ts
│   ├── dto/                      # Common DTOs
│   │   └── response.handler.ts
│   ├── guards/                   # Auth guards
│   ├── pipes/                    # Custom pipes
│   ├── ip.extractor.ts          # IP extraction utility
│   ├── s3.util.ts               # AWS S3 operations
│   └── index.ts
│
├── modules/                       # Feature modules
│   │
│   ├── auth/                     # Authentication & Authorization
│   │   ├── device/              # Device management
│   │   ├── session/             # Session management
│   │   ├── token/               # Token management
│   │   ├── strategies/          # Passport strategies
│   │   ├── dto/                 # Auth DTOs
│   │   ├── entities/            # Auth entities
│   │   │   ├── auth.entity.ts
│   │   │   ├── device_info.entity.ts
│   │   │   ├── otp_code.entity.ts
│   │   │   ├── session.entity.ts
│   │   │   ├── refresh_token.entity.ts
│   │   │   └── password-reset.entity.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── auth.module.ts
│   │   └── oauth.service.ts
│   │
│   ├── users/                    # User Profile Management
│   │   ├── entities/
│   │   │   ├── user-profile.entity.ts
│   │   │   └── index.ts
│   │   ├── dto/
│   │   └── users.module.ts
│   │
│   ├── organizations/            # Organization Management
│   │   ├── entities/
│   │   │   ├── organization.entity.ts
│   │   │   └── index.ts
│   │   ├── dto/
│   │   └── organizations.module.ts
│   │
│   ├── files/                    # File Upload & Management
│   │   ├── files.controller.ts
│   │   ├── files.service.ts
│   │   └── files.module.ts
│   │
│   ├── mail/                     # Email Service
│   │   ├── brevo.mailer.ts
│   │   ├── console.mailer.ts
│   │   ├── email-templates.service.ts
│   │   ├── mail.service.ts
│   │   ├── mail.types.ts
│   │   └── mail.module.ts
│   │
│   └── index.ts                  # Barrel exports
│
├── config/                        # Configuration
├── migrations/                    # Database migrations
├── app.module.ts                 # Root application module
├── app.controller.ts             # Root controller
├── app.service.ts                # Root service
├── main.ts                       # Application entry point
└── data-source.ts                # TypeORM data source
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js >= 20.x
- pnpm >= 9.7.0
- PostgreSQL 16+

### Installation

```bash
# Install dependencies
pnpm install

# Setup environment
cp .env.example .env
# Edit .env with your credentials

# Run migrations
pnpm migration:run

# Seed SuperAdmin (optional but recommended)
pnpm seed:superadmin

# Start development server
pnpm dev
```

### Available Scripts

```bash
pnpm dev              # Start in watch mode
pnpm build            # Build for production
pnpm start            # Start production server
pnpm test             # Run unit tests
pnpm test:e2e         # Run E2E tests
pnpm lint             # Lint code
pnpm format           # Format code

# Database
pnpm migration:run         # Run migrations
pnpm migration:revert      # Revert last migration
pnpm generate:migration NAME  # Create new migration
pnpm seed:superadmin       # Create SuperAdmin user
```

---

## 📡 API Documentation

Once running, access:

- **API**: http://localhost:4000
- **Swagger UI**: http://localhost:4000/api/docs
- **Health Check**: http://localhost:4000/api

---

## 🔑 Key Features

### Authentication Module (`modules/auth/`)

- ✅ User registration & email verification
- ✅ Login with JWT tokens
- ✅ Google OAuth integration
- ✅ Password reset flow
- ✅ Email change with verification
- ✅ Refresh token rotation
- ✅ Device tracking & management
- ✅ Session management

### Users Module (`modules/users/`)

- ✅ User profile entity
- 🔄 Ready for profile management endpoints

### Organizations Module (`modules/organizations/`)

- ✅ Organization entity
- ✅ Multi-tenant support
- 🔄 Ready for organization management

### Files Module (`modules/files/`)

- ✅ AWS S3 integration
- ✅ Signed URL generation
- ✅ File upload support

### Mail Module (`modules/mail/`)

- ✅ Brevo (Sendinblue) integration
- ✅ Email templates
- ✅ Console mailer for development

---

## 🏛️ Architecture Principles

### 1. Feature-First Organization

Each feature lives in its own module with everything it needs:

- Controllers (HTTP endpoints)
- Services (Business logic)
- Entities (Database models)
- DTOs (Data validation)
- Sub-modules (Feature components)

### 2. Clear Separation of Concerns

- `common/` - Shared utilities used across modules
- `modules/` - Feature-specific code
- `config/` - Application configuration
- `migrations/` - Database schema changes

### 3. Dependency Injection

All dependencies are injected through constructors following NestJS patterns.

### 4. Type Safety

Full TypeScript with strict type checking throughout.

---

## 📚 Module Details

### Auth Module

**Path**: `modules/auth/` **Endpoints**: `/api/v1/auth/*`

Key Features:

- JWT-based authentication
- Refresh token with rotation
- Device fingerprinting
- Session management
- OAuth integration (Google)
- Password reset via email
- Email change with verification

Sub-modules:

- `device/` - Device management
- `session/` - Session CRUD operations
- `token/` - Token debugging & management
- `strategies/` - Passport strategies

### Users Module

**Path**: `modules/users/` **Status**: Entity ready, endpoints can be added

Future endpoints:

- `GET /api/v1/users/profile` - Get user profile
- `PATCH /api/v1/users/profile` - Update profile
- `DELETE /api/v1/users/account` - Delete account

### Organizations Module

**Path**: `modules/organizations/` **Status**: Entity ready, endpoints can be added

Future endpoints:

- `GET /api/v1/organizations` - List organizations
- `POST /api/v1/organizations` - Create organization
- `GET /api/v1/organizations/:id` - Get organization
- `PATCH /api/v1/organizations/:id` - Update organization

### Files Module

**Path**: `modules/files/` **Endpoints**: `/api/v1/files/*`

Features:

- S3 integration for file storage
- Signed URL generation for secure access
- File upload support

### Mail Module

**Path**: `modules/mail/` **Usage**: Injected into other modules

Features:

- Email verification
- Password reset emails
- Email change verification
- Welcome emails
- Template-based emails

---

## 🛡️ Security Features

- JWT authentication with refresh tokens
- Token rotation on refresh
- Device tracking
- Session management
- Password hashing with bcrypt
- Email verification required
- Rate limiting ready
- CORS configured

---

## 🗄️ Database

### Entities

- **Auth** - User authentication data
- **UsersProfile** - User profile information
- **Organization** - Organization data
- **DeviceInfo** - Tracked devices
- **Session** - Active sessions
- **RefreshToken** - Refresh token history
- **OtpCode** - OTP codes for verification
- **PasswordReset** - Password reset tokens

### Migrations

Located in `src/migrations/` Run with: `pnpm migration:run`

---

## 🧪 Testing

```bash
# Unit tests
pnpm test

# E2E tests
pnpm test:e2e

# Coverage
pnpm test:cov
```

---

## 📝 Environment Variables

See `.env.example` for required variables:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/dbname

# Server
API_PORT=4000
NODE_ENV=development

# JWT
JWT_SECRET=your-jwt-secret
JWT_REFRESH_SECRET=your-refresh-secret
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Google OAuth
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret

# AWS S3
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_REGION=us-east-1
AWS_S3_BUCKET=your-bucket

# Email (Brevo)
BREVO_API_KEY=your-api-key
MAIL_DEFAULT_FROM_EMAIL=noreply@example.com

# CORS
WEB_ORIGIN=http://localhost:3000
```

---

## 🔄 Adding New Features

### 1. Create Module

```bash
nest g module modules/new-feature
nest g controller modules/new-feature
nest g service modules/new-feature
```

### 2. Add Entity

```typescript
// modules/new-feature/entities/new-feature.entity.ts
@Entity()
export class NewFeature {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  // ... fields
}
```

### 3. Add DTOs

```typescript
// modules/new-feature/dto/create-new-feature.dto.ts
export class CreateNewFeatureDto {
  @IsString()
  name: string;
}
```

### 4. Implement Logic

Follow existing patterns in other modules

---

## 🎯 Best Practices

1. **Feature Modules** - Group related functionality
2. **DTOs** - Validate all input
3. **Services** - Keep business logic in services
4. **Controllers** - Keep controllers thin
5. **Type Safety** - Use TypeScript strictly
6. **Error Handling** - Use NestJS exception filters
7. **Logging** - Use NestJS logger
8. **Testing** - Write tests for critical paths

---

## 📖 Further Reading

- [NestJS Documentation](https://docs.nestjs.com/)
- [TypeORM Documentation](https://typeorm.io/)
- [Architecture Review](../../ARCHITECTURE_REVIEW.md)
- [Refactoring Summary](../../BACKEND_REFACTORING_SUMMARY.md)

---

## 🤝 Contributing

1. Create a feature branch
2. Make changes following existing patterns
3. Write/update tests
4. Update documentation
5. Submit PR

---

**Built with ❤️ using NestJS**
