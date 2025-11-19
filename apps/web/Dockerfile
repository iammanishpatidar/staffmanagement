# --- base
FROM node:20-alpine AS base
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.7.0 --activate

# --- deps
FROM base AS deps
COPY pnpm-lock.yaml package.json pnpm-workspace.yaml tsconfig.base.json turbo.json ./
COPY apps/web/package.json apps/web/
COPY packages/tsconfig packages/tsconfig
COPY packages/shared packages/shared
COPY packages/db/package.json packages/db/
RUN pnpm fetch
COPY apps/web apps/web
COPY packages/db packages/db
RUN pnpm -w install --prefer-offline

# --- build
FROM deps AS build
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
RUN pnpm --filter web build

# --- run
FROM base AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build /app /app
EXPOSE 3000
CMD ["pnpm","--filter","web","start"]
