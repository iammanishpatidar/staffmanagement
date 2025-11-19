# @acme/database

Shared database package containing all entities, migrations, and database configuration for the SAi
monorepo.

## Structure

```
src/
├── entities/              # All database entities
│   ├── auth.entity.ts
│   ├── user-profile.entity.ts
│   ├── organization.entity.ts
│   └── ... (other entities)
├── migrations/            # Database migrations
├── repositories/          # Custom repositories (optional)
├── data-source.ts        # TypeORM data source configuration
└── index.ts              # Main exports
```

## Usage

### In NestJS Applications

```typescript
import {
  Auth,
  UsersProfile,
  Organization,
  // ... other entities
} from '@acme/database';

// In your module
@Module({
  imports: [TypeOrmModule.forFeature([Auth, UsersProfile, Organization])],
})
export class YourModule {}
```

### Running Migrations

```bash
# From the database package directory
pnpm migration:run

# Or from the root
pnpm --filter @acme/database migration:run
```

## Features

- ✅ Shared entities across all apps
- ✅ Centralized migrations
- ✅ Type-safe database models
- ✅ Single source of truth for database schema

## Entities

### Auth Module

- `Auth` - User authentication
- `DeviceInfo` - Device tracking
- `OtpCode` - OTP codes for verification
- `Session` - User sessions
- `RefreshToken` - Refresh token history
- `PasswordReset` - Password reset tokens

### User Module

- `UsersProfile` - User profile information

### Organization Module

- `Organization` - Organization data

## Development

```bash
# Watch mode (rebuild on changes)
pnpm dev

# Build
pnpm build
```

## Migration Commands

```bash
# Generate a new migration
pnpm migration:generate src/migrations/MigrationName

# Run migrations
pnpm migration:run

# Revert last migration
pnpm migration:revert
```
