#!/bin/sh
set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "${GREEN}[SUPERADMIN] Starting initialization...${NC}"

# Wait for PostgreSQL
echo "${YELLOW}[SUPERADMIN] Waiting for PostgreSQL...${NC}"
until nc -z db 5432; do
  echo "${YELLOW}[SUPERADMIN] PostgreSQL is unavailable - sleeping${NC}"
  sleep 2
done
echo "${GREEN}[SUPERADMIN] PostgreSQL is ready${NC}"

# Wait for Redis
echo "${YELLOW}[SUPERADMIN] Waiting for Redis...${NC}"
until nc -z redis 6379; do
  echo "${YELLOW}[SUPERADMIN] Redis is unavailable - sleeping${NC}"
  sleep 2
done
echo "${GREEN}[SUPERADMIN] Redis is ready${NC}"

# Wait for API to be healthy
echo "${YELLOW}[SUPERADMIN] Waiting for API service...${NC}"
until nc -z api 4000; do
  echo "${YELLOW}[SUPERADMIN] API is unavailable - sleeping${NC}"
  sleep 2
done
echo "${GREEN}[SUPERADMIN] API is ready${NC}"

# Start application
echo "${GREEN}[SUPERADMIN] Starting application...${NC}"
cd /app/apps/superadmin
exec pnpm start:prod

