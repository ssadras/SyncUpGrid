import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@prisma/client";
import { sqliteDatabasePath } from "../../prisma/databasePath.cjs";

// Cached on globalThis so dev-mode hot-reload doesn't spawn a new
// PrismaClient (and a new SQLite connection) on every file change.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createClient(): PrismaClient {
  // Prisma 7 talks to SQLite through a driver adapter rather than a built-in engine.
  const client = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: sqliteDatabasePath(process.env.DATABASE_URL) }),
  });

  // WAL mode lets readers and writers proceed concurrently instead of
  // blocking each other (SQLite's default rollback-journal mode serializes
  // writers), and a busy_timeout means a brief write contention retries
  // instead of immediately throwing "database is locked" — both matter once
  // more than one respondent can hit the app at the same moment. Applied once
  // per client; safe to fire-and-forget since it only affects performance
  // under contention, not correctness.
  // These PRAGMAs return their new value as a result row, so they need
  // $queryRawUnsafe (not $executeRawUnsafe, which rejects statements that
  // return rows).
  client
    .$queryRawUnsafe("PRAGMA journal_mode=WAL;")
    .then(() => client.$queryRawUnsafe("PRAGMA busy_timeout=5000;"))
    .catch((err) => console.error("[prisma] Failed to apply SQLite pragmas:", err));

  return client;
}

function getClient(): PrismaClient {
  globalForPrisma.prisma ??= createClient();
  return globalForPrisma.prisma;
}

// Created on first use rather than at import: `next build` evaluates route
// modules to collect page data, and the build environment (e.g. the Docker
// build stage) has no DATABASE_URL — nor should building ever open, and so
// create, the database file. Methods are bound to the real client so `this`
// inside Prisma's own code is never the proxy.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
