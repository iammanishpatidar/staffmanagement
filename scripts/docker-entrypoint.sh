#!/bin/sh
set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "${GREEN}[API] Starting initialization...${NC}"

# Wait for PostgreSQL
echo "${YELLOW}[API] Waiting for PostgreSQL...${NC}"
until nc -z db 5432; do
  echo "${YELLOW}[API] PostgreSQL is unavailable - sleeping${NC}"
  sleep 2
done
echo "${GREEN}[API] PostgreSQL is ready${NC}"

# Wait for Redis
echo "${YELLOW}[API] Waiting for Redis...${NC}"
until nc -z redis 6379; do
  echo "${YELLOW}[API] Redis is unavailable - sleeping${NC}"
  sleep 2
done
echo "${GREEN}[API] Redis is ready${NC}"

# Run migrations
echo "${YELLOW}[API] Running database migrations...${NC}"
cd /app/apps/backend
pnpm migration:run || {
  echo "${RED}[API] Migration failed${NC}"
  exit 1
}
echo "${GREEN}[API] Migrations completed${NC}"

# Start application
echo "${GREEN}[API] Starting application...${NC}"
exec pnpm start:prod

