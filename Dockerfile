
#
# This Dockerfile can build ANY service in the monorepo
# Usage:
#   docker build --target api -t sai-api .
#   docker build --target superadmin -t sai-superadmin .
#   docker build --target all -t sai-all .
#
# ================================

# ================================
# Stage 0: Base - Common Setup
# ================================
FROM node:20-bookworm-slim AS base

# Install essential tools for all services
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    openssl \
    dumb-init \
    netcat-openbsd \
    postgresql-client \
    && rm -rf /var/lib/apt/lists/*

# Enable PNPM
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# ================================
# Stage 1: Dependencies - Install All Packages
# ================================
FROM base AS dependencies

# Copy workspace configuration
COPY pnpm-lock.yaml package.json pnpm-workspace.yaml ./
COPY turbo.json tsconfig.base.json ./

# Copy all package.json files (for proper dependency resolution)
COPY apps/backend/package.json ./apps/backend/
COPY apps/superadmin/package.json ./apps/superadmin/
COPY packages/database/package.json ./packages/database/
COPY packages/shared/package.json ./packages/shared/
COPY packages/tsconfig/package.json ./packages/tsconfig/
COPY packages/eslint-config/package.json ./packages/eslint-config/

# Fetch and install dependencies
RUN pnpm fetch
COPY apps ./apps
COPY packages ./packages
RUN pnpm install --frozen-lockfile --offline

# ================================
# Stage 2: Builder - Build All Packages
# ================================
FROM dependencies AS builder

ENV NODE_ENV=production

# Build shared packages first (dependency order matters)
RUN pnpm --filter @acme/database build
RUN pnpm --filter @acme/shared build

# Build both services
RUN pnpm --filter api build
RUN pnpm --filter superadmin-api build

# ================================
# Stage 3a: API Service (Production)
# ================================
FROM base AS api

ENV NODE_ENV=production
ENV PORT=4000
ENV PNPM_HOME=/app/.pnpm
ENV PATH=$PNPM_HOME:$PATH

WORKDIR /app

# Create non-root user with proper home directory
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --home /home/nestjs nestjs && \
    mkdir -p /home/nestjs/.cache /app/.pnpm && \
    chown -R nestjs:nodejs /home/nestjs /app/.pnpm

# Copy built artifacts
COPY --from=builder --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/packages ./packages
COPY --from=builder --chown=nestjs:nodejs /app/apps/backend ./apps/backend
COPY --from=builder --chown=nestjs:nodejs /app/pnpm-workspace.yaml ./
COPY --from=builder --chown=nestjs:nodejs /app/package.json ./

# Copy entrypoint script
COPY --chown=nestjs:nodejs scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Create necessary directories
RUN mkdir -p /app/apps/backend/uploads /app/apps/backend/logs && \
    chown -R nestjs:nodejs /app/apps/backend/uploads /app/apps/backend/logs

# Switch to non-root user
USER nestjs

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD node -e "require('http').get('http://localhost:4000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

EXPOSE 4000

# Use dumb-init with entrypoint script
ENTRYPOINT ["dumb-init", "--", "/usr/local/bin/docker-entrypoint.sh"]
CMD ["pnpm", "--filter", "api", "start:prod"]

# ================================
# Stage 3b: Superadmin Service (Production)
# ================================
FROM base AS superadmin

ENV NODE_ENV=production
ENV PORT=5000
ENV PNPM_HOME=/app/.pnpm
ENV PATH=$PNPM_HOME:$PATH

WORKDIR /app

# Create non-root user with proper home directory
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --home /home/nestjs nestjs && \
    mkdir -p /home/nestjs/.cache /app/.pnpm && \
    chown -R nestjs:nodejs /home/nestjs /app/.pnpm

# Copy built artifacts
COPY --from=builder --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/packages ./packages
COPY --from=builder --chown=nestjs:nodejs /app/apps/superadmin ./apps/superadmin
COPY --from=builder --chown=nestjs:nodejs /app/apps/backend/src/common ./apps/backend/src/common
COPY --from=builder --chown=nestjs:nodejs /app/pnpm-workspace.yaml ./
COPY --from=builder --chown=nestjs:nodejs /app/package.json ./

# Copy entrypoint script
COPY --chown=nestjs:nodejs scripts/docker-entrypoint-superadmin.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Create necessary directories
RUN mkdir -p /app/apps/superadmin/logs && \
    chown -R nestjs:nodejs /app/apps/superadmin/logs

# Switch to non-root user
USER nestjs

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD node -e "require('http').get('http://localhost:5000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

EXPOSE 5000

# Use dumb-init with entrypoint script
ENTRYPOINT ["dumb-init", "--", "/usr/local/bin/docker-entrypoint.sh"]
CMD ["pnpm", "--filter", "superadmin-api", "start:prod"]

# ================================
# Stage 4: All Services (Development/Testing)
# ================================
FROM base AS all

ENV NODE_ENV=development

WORKDIR /app

# Copy everything
COPY --from=builder --chown=root:root /app /app

# Install additional dev tools
RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    curl \
    && rm -rf /var/lib/apt/lists/*

EXPOSE 4000 5000

# Default to API in development mode
CMD ["pnpm", "--filter", "api", "dev"]

