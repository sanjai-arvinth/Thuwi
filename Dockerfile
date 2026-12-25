# syntax=docker/dockerfile:1
# ── Thuwi · production image (Next.js standalone) ─────────────────────────
FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# 1) Install all deps (dev deps are needed for the build)
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# 2) Build the standalone server
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 3) Minimal runtime: only the traced server files, static assets and migrations
FROM base AS run
# NEXT_MANUAL_SIG_HANDLE lets Thuwi own SIGTERM, so `docker stop` takes a final backup before exiting.
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:/app/data/thuwi.db \
    BACKUP_DIR=/app/backups \
    NEXT_MANUAL_SIG_HANDLE=true
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/scripts/user.mjs ./scripts/user.mjs
# libsql picks its native binary with a dynamic require() that file tracing
# can't follow — copy the loader and the platform binaries explicitly.
COPY --from=build --chown=node:node /app/node_modules/libsql ./node_modules/libsql
COPY --from=build --chown=node:node /app/node_modules/@libsql ./node_modules/@libsql
COPY --from=build --chown=node:node /app/node_modules/@neon-rs ./node_modules/@neon-rs
COPY --from=build --chown=node:node /app/node_modules/detect-libc ./node_modules/detect-libc
RUN mkdir -p /app/data /app/backups && chown node:node /app/data /app/backups
USER node
VOLUME ["/app/data", "/app/backups"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Each account's database is migrated automatically the first time it's used.
CMD ["node", "server.js"]
