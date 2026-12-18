// Prisma 5 resolved a relative `file:` DATABASE_URL (e.g. "file:./dev.db" or
// "file:./data/prod.db") against the directory of prisma/schema.prisma. Prisma 7
// hands the path to the SQLite driver as-is, which resolves it against the
// process's working directory instead. Anchoring it to <cwd>/prisma here keeps
// existing databases (prisma/dev.db, the /app/prisma/data volume) where they
// were. cwd is the project root in dev and /app in the production image.
//
// Plain CommonJS so the Next.js app, prisma.config.ts and scripts/seed-admin.cjs
// can all share it (the production image ships prisma/ but not src/).

const path = require("path");

/** @param {string | undefined} databaseUrl */
function sqliteDatabasePath(databaseUrl) {
  if (!databaseUrl || !databaseUrl.startsWith("file:")) {
    throw new Error('DATABASE_URL must be a SQLite "file:" URL.');
  }
  // Drop any query string (e.g. "?connection_limit=1"); the driver only takes a path.
  const filePath = databaseUrl.slice("file:".length).split("?")[0];
  return path.resolve(process.cwd(), "prisma", filePath);
}

module.exports = { sqliteDatabasePath };
