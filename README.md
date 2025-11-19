# 🤖 SAi - Self Assessment AI Platform

> An intelligent platform for AI-powered self-assessments with multi-tenant architecture

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11.0-red.svg)](https://nestjs.com/)
[![Next.js](https://img.shields.io/badge/Next.js-15.5-black.svg)](https://nextjs.org/)
[![pnpm](https://img.shields.io/badge/pnpm-10.15-orange.svg)](https://pnpm.io/)

---

## 📚 Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Development](#development)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)

---

## 🎯 Overview

SAi is a comprehensive self-assessment platform that leverages AI to provide intelligent assessments
for users and organizations. The platform features:

- 🔐 **Secure Authentication**: JWT-based auth with refresh tokens, device tracking, and OAuth
- 👥 **Multi-tenant**: Organization-based access control
- 🤖 **AI-Powered**: Intelligent assessment generation and analysis
- 📊 **Analytics**: Comprehensive reporting and insights
- 🎨 **Modern UI**: Beautiful, responsive interface built with Next.js and Tailwind
- ⚡ **High Performance**: Built on NestJS microservices architecture
- 🛡️ **Admin Panel**: Separate SuperAdmin API for platform management

---

## 🏗️ Architecture

This is a **monorepo** managed by **pnpm workspaces** and **Turborepo**, containing:

```
┌─────────────────────────────────────────────────────────┐
│                      SAi Platform                        │
├─────────────┬──────────────┬──────────────┬─────────────┤
│   Web App   │  Backend API │ SuperAdmin   │  Packages   │
│  (Next.js)  │  (NestJS)    │ API (NestJS) │  (Shared)   │
│             │              │              │             │
│  Port 3000  │  Port 4000   │  Port 5000   │  Libraries  │
└─────────────┴──────────────┴──────────────┴─────────────┘
                      │
              ┌───────┴────────┐
              │  PostgreSQL     │
              │  Port 5432      │
              └─────────────────┘
```

### Applications

- **`apps/web`**: User-facing Next.js application
- **`apps/backend`**: Main API for user operations (NestJS)
- **`apps/superadmin`**: Admin API for platform management (NestJS)

### Packages

- **`@acme/shared`**: Shared utilities and types
- **`@acme/tsconfig`**: Shared TypeScript configurations
- **`@acme/eslint-config`**: Shared ESLint configurations

---

## 🛠️ Tech Stack

### Backend

- **Framework**: [NestJS](https://nestjs.com/) - Progressive Node.js framework
- **Database**: [PostgreSQL](https://www.postgresql.org/) - Robust relational database
- **ORM**: [TypeORM](https://typeorm.io/) - TypeScript ORM
- **Authentication**: JWT + Passport + Google OAuth
- **File Storage**: AWS S3
- **Email**: Brevo (formerly Sendinblue)
- **API Docs**: Swagger/OpenAPI

### Frontend

- **Framework**: [Next.js 15](https://nextjs.org/) - React framework with App Router
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) - Utility-first CSS
- **UI Components**: [shadcn/ui](https://ui.shadcn.com/) - Beautifully designed components
- **State Management**: Zustand - Lightweight state management
- **Forms**: React Hook Form + Zod validation
- **HTTP Client**: Axios

### DevOps & Tools

- **Monorepo**: pnpm workspaces + Turborepo
- **Language**: TypeScript
- **Containerization**: Docker + Docker Compose
- **Code Quality**: ESLint, Prettier, Husky
- **Commits**: Commitlint, Commitizen
- **Testing**: Jest (backend), Vitest (frontend)

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** >= 20.x
- **pnpm** >= 9.7.0
- **Docker & Docker Compose** (optional, for containerized development)
- **PostgreSQL** 16+ (or use Docker)

### Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd SAi
   ```

2. **Install dependencies**

   ```bash
   pnpm install
   ```

3. **Set up environment variables**

   ```bash
   # Backend API
   cd apps/backend
   cp .env.example .env
   # Edit .env with your credentials

   # Web App
   cd ../web
   cp .env.local.example .env.local
   # Edit .env.local with your API URL
   ```

4. **Start the database**

   ```bash
   # Option A: Using Docker
   docker-compose up db

   # Option B: Use your local PostgreSQL
   # Make sure it's running on port 5432
   ```

5. **Run database migrations**

   ```bash
   cd apps/backend
   pnpm migration:run
   ```

6. **Seed SuperAdmin user** (optional but recommended)

   ```bash
   pnpm seed:superadmin
   ```

   Default credentials:
   - Email: `superadmin@sai.com`
   - Password: `SuperAdmin@123`
   - Role: `admin`

7. **Start development servers**

   ```bash
   # From root directory - starts all apps
   pnpm dev

   # Or start individual apps:
   cd apps/backend && pnpm dev      # API on http://localhost:4000
   cd apps/superadmin && pnpm dev   # Admin API on http://localhost:5000
   cd apps/web && pnpm dev          # Web on http://localhost:3000
   ```

8. **Access the applications**
   - 🌐 **Web App**: http://localhost:3000
   - 📡 **Backend API**: http://localhost:4000
   - 📡 **API Docs**: http://localhost:4000/api/docs
   - 🔐 **SuperAdmin API**: http://localhost:5000
   - 🔐 **Admin API Docs**: http://localhost:5000/api/docs

---

## 📁 Project Structure

```
SAi/
├── apps/
│   ├── backend/              # Main API (NestJS)
│   │   ├── src/
│   │   │   ├── auth/        # Authentication module
│   │   │   ├── files/       # File upload module
│   │   │   ├── mail/        # Email module
│   │   │   ├── migrations/  # Database migrations
│   │   │   ├── utilities/   # Helpers & interceptors
│   │   │   └── main.ts      # Entry point
│   │   ├── test/            # E2E tests
│   │   ├── .env             # Environment variables
│   │   ├── Dockerfile       # Production container
│   │   └── package.json
│   │
│   ├── superadmin/          # SuperAdmin API (NestJS)
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   └── app.module.ts
│   │   └── package.json
│   │
│   └── web/                 # User Frontend (Next.js)
│       ├── app/             # App router pages
│       ├── components/      # React components
│       ├── services/        # API services
│       ├── stores/          # State management
│       ├── types/           # TypeScript types
│       └── package.json
│
├── packages/
│   ├── eslint-config/       # Shared ESLint configs
│   ├── shared/              # Shared utilities & types
│   └── tsconfig/            # Shared TypeScript configs
│
├── scripts/                 # Build & utility scripts
├── .husky/                  # Git hooks
├── docker-compose.yml       # Local development setup
├── turbo.json              # Turborepo configuration
├── pnpm-workspace.yaml     # Workspace definition
└── package.json            # Root package config
```

---

## 💻 Development

### Available Scripts

#### Root Level

```bash
pnpm dev              # Start all apps in dev mode
pnpm build            # Build all apps
pnpm test             # Run all tests
pnpm lint             # Lint all apps
pnpm format           # Format code with Prettier
pnpm clean            # Clean all node_modules and build outputs
pnpm commit           # Commit with commitizen (recommended)
pnpm seed:superadmin  # Create default SuperAdmin user
```

#### Backend API

```bash
cd apps/backend
pnpm dev              # Start dev server with watch mode
pnpm build            # Build for production
pnpm start            # Start production server
pnpm test             # Run unit tests
pnpm test:e2e         # Run E2E tests
pnpm migration:run    # Run pending migrations
pnpm migration:revert # Revert last migration
pnpm generate:migration NAME  # Generate new migration
pnpm seed:superadmin  # Create SuperAdmin user
```

#### SuperAdmin API

```bash
cd apps/superadmin
pnpm dev              # Start dev server
pnpm build            # Build for production
pnpm start            # Start production server
```

#### Web App

```bash
cd apps/web
pnpm dev              # Start dev server
pnpm build            # Build for production
pnpm start            # Start production server
```

### Database Migrations

```bash
# Generate a new migration
pnpm generate:migration CreateUsersTable

# Run migrations
pnpm migration:run

# Revert last migration
pnpm migration:revert
```

### Code Quality

```bash
# Lint code
pnpm lint

# Format code
pnpm format

# Type check
cd apps/backend && pnpm tsc --noEmit
cd apps/web && pnpm tsc --noEmit
```

### Git Workflow

```bash
# Using commitizen (recommended)
git add .
pnpm commit

# Commit types:
# feat: New feature
# fix: Bug fix
# docs: Documentation
# style: Formatting
# refactor: Code restructuring
# test: Adding tests
# chore: Maintenance
```

---

## 🧪 Testing

### Backend Tests

```bash
cd apps/backend

# Unit tests
pnpm test

# Watch mode
pnpm test:watch

# Coverage
pnpm test:cov

# E2E tests
pnpm test:e2e
```

### Frontend Tests

```bash
cd apps/web

# Run tests
pnpm test

# Watch mode
pnpm test:watch
```

---

## 🐳 Docker Deployment

### Development

```bash
# Start all services
docker-compose up

# Start specific service
docker-compose up web
docker-compose up backend
docker-compose up superadmin

# Build and start
docker-compose up --build

# Stop all services
docker-compose down

# Stop and remove volumes
docker-compose down -v
```

### Production

```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Start production stack
docker-compose -f docker-compose.prod.yml up -d
```

---

## 🔐 Environment Variables

### Backend API (`apps/backend/.env`)

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/dbname

# Server
API_PORT=4000
NODE_ENV=development

# Authentication
JWT_SECRET=your-jwt-secret-key
JWT_REFRESH_SECRET=your-refresh-secret-key
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# AWS S3
AWS_ACCESS_KEY_ID=your-aws-key
AWS_SECRET_ACCESS_KEY=your-aws-secret
AWS_REGION=us-east-1
AWS_S3_BUCKET=your-bucket-name

# Email (Brevo)
BREVO_API_KEY=your-brevo-api-key
MAIL_DEFAULT_FROM_EMAIL=noreply@example.com

# CORS
WEB_ORIGIN=http://localhost:3000
```

### Web App (`apps/web/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id
```

---

## 📊 API Documentation

### Backend API

- **Swagger UI**: http://localhost:4000/api/docs
- **OpenAPI JSON**: http://localhost:4000/api/docs-json

### SuperAdmin API

- **Swagger UI**: http://localhost:5000/api/docs
- **OpenAPI JSON**: http://localhost:5000/api/docs-json

### Key Endpoints

#### Authentication

- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/google` - Google OAuth
- `POST /api/v1/auth/refresh` - Refresh access token
- `POST /api/v1/auth/logout` - Logout

#### Users

- `GET /api/v1/users/profile` - Get user profile
- `PATCH /api/v1/users/profile` - Update profile

---

## 🚀 Deployment

### Vercel (Frontend)

1. Connect your repository to Vercel
2. Set environment variables
3. Deploy automatically on push to main

### Railway/Render (Backend)

1. Connect your repository
2. Set environment variables
3. Configure build command: `pnpm install && pnpm --filter api build`
4. Configure start command: `pnpm --filter api start`

### AWS/DigitalOcean (Docker)

1. Build production images
2. Push to container registry
3. Deploy using docker-compose or Kubernetes

---

## 🤝 Contributing

We welcome contributions! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes
4. Run tests: `pnpm test`
5. Commit using commitizen: `pnpm commit`
6. Push to your fork: `git push origin feature/amazing-feature`
7. Open a Pull Request

### Code Style

- Follow existing code style
- Use TypeScript strict mode
- Write tests for new features
- Update documentation

---

## 📝 Additional Documentation

- [Backend API README](./apps/backend/README.md) - Backend documentation
- [SuperAdmin API README](./apps/superadmin/README.md) - SuperAdmin documentation
- [SuperAdmin Seeder](./SUPERADMIN_SEEDER.md) - How to create admin users
- [Database Package](./packages/database/README.md) - Shared database package

---

## 📄 License

UNLICENSED - Private project

---

## 👥 Team

- **Development**: [Your Team]
- **Contact**: [your-email@example.com]

---

## 🙏 Acknowledgments

- [NestJS](https://nestjs.com/) - Backend framework
- [Next.js](https://nextjs.org/) - Frontend framework
- [shadcn/ui](https://ui.shadcn.com/) - UI components
- [Turborepo](https://turbo.build/) - Monorepo management

---

**Made with ❤️ by the SAi Team**
