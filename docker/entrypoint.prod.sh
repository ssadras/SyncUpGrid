#!/bin/sh
# Production entrypoint: apply any pending migrations, ensure the bootstrap
# admin account exists, then start the server.
# Runs as the non-root `node` user (set via USER in Dockerfile.prod).
set -e

echo "[entrypoint] Applying database migrations..."
npx prisma migrate deploy

echo "[entrypoint] Seeding bootstrap admin (if needed)..."
node scripts/seed-admin.cjs

echo "[entrypoint] Starting Next.js..."
exec npx next start -p 3000
