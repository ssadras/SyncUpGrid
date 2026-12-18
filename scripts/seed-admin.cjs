#!/usr/bin/env node
// Ensures a bootstrap ADMIN account exists, using ADMIN_USERNAME /
// ADMIN_PASSWORD / ADMIN_DISPLAY_NAME from the environment. Idempotent —
// safe to run on every container start.
//
// Three cases, in order:
//   1. A placeholder row from the add_users_and_ownership migration
//      (username '__bootstrap__') exists — claim it: give it the real
//      username/password/display name, keeping its id so any polls that
//      were backfilled to it during that migration stay attached to it.
//   2. A user with the target username already exists — leave it alone
//      (already seeded on a previous boot; don't clobber a changed password).
//   3. Neither — fresh install, just create a normal admin row.
//
// Password hashing matches src/lib/password.ts exactly (scrypt, "salt:hash"
// hex) so the app can verify logins against whatever this script writes.

const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");
const { PrismaClient } = require("@prisma/client");
const { randomBytes, scryptSync } = require("crypto");
const { sqliteDatabasePath } = require("../prisma/databasePath.cjs");

const KEY_LENGTH = 64;
const PLACEHOLDER_PASSWORD = "changeme";

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `${salt}:${hash}`;
}

async function main() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  const displayName = process.env.ADMIN_DISPLAY_NAME || username;

  if (!username || !password) {
    console.log("[seed-admin] ADMIN_USERNAME/ADMIN_PASSWORD not set — skipping bootstrap admin seed.");
    return;
  }

  if (process.env.NODE_ENV === "production" && password === PLACEHOLDER_PASSWORD) {
    throw new Error(
      "[seed-admin] Refusing to seed the admin account: ADMIN_PASSWORD is still the sample " +
        "value from .env.example. Set a real password before running in production."
    );
  }

  if (
    process.env.NODE_ENV === "production" &&
    (password.length < 12 || password.includes("REPLACE_ME"))
  ) {
    throw new Error(
      "[seed-admin] Refusing to seed the admin account: in production ADMIN_PASSWORD must be at least " +
        "12 characters and must not be the REPLACE_ME sample from .env.production.example."
    );
  }

  const prisma = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: sqliteDatabasePath(process.env.DATABASE_URL) }),
  });
  try {
    const placeholder = await prisma.user.findUnique({ where: { username: "__bootstrap__" } });
    if (placeholder) {
      await prisma.user.update({
        where: { id: placeholder.id },
        data: { username, passwordHash: hashPassword(password), displayName, role: "ADMIN" },
      });
      console.log(`[seed-admin] Claimed bootstrap admin placeholder as "${username}".`);
      return;
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      console.log(`[seed-admin] Admin user "${username}" already exists — leaving it as-is.`);
      return;
    }

    await prisma.user.create({
      data: { username, passwordHash: hashPassword(password), displayName, role: "ADMIN" },
    });
    console.log(`[seed-admin] Created admin user "${username}".`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
