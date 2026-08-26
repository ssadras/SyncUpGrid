import { PrismaClient } from "@prisma/client";

// Standard Next.js dev-mode singleton so hot-reload doesn't spawn a new
// PrismaClient (and a new SQLite connection pool) on every file change.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaPragmasApplied: boolean | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// WAL mode lets readers and writers proceed concurrently instead of
// blocking each other (SQLite's default rollback-journal mode serializes
// writers), and a busy_timeout means a brief write contention retries
// instead of immediately throwing "database is locked" — both matter once
// more than one respondent can hit the app at the same moment. Applied once
// per process; safe to fire-and-forget since it only affects performance
// under contention, not correctness.
if (!globalForPrisma.prismaPragmasApplied) {
  globalForPrisma.prismaPragmasApplied = true;
  // These PRAGMAs return their new value as a result row, so they need
  // $queryRawUnsafe (not $executeRawUnsafe, which rejects statements that
  // return rows).
  prisma
    .$queryRawUnsafe("PRAGMA journal_mode=WAL;")
    .then(() => prisma.$queryRawUnsafe("PRAGMA busy_timeout=5000;"))
    .catch((err) => console.error("[prisma] Failed to apply SQLite pragmas:", err));
}
