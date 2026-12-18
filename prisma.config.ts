import { defineConfig } from "prisma/config";
import { sqliteDatabasePath } from "./prisma/databasePath.cjs";

// Prisma 7 no longer reads the datasource URL from schema.prisma, and the CLI
// does not load .env itself — DATABASE_URL must already be in the environment
// (docker compose's env_file, CI, or `set -a; . ./.env; set +a`).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: `file:${sqliteDatabasePath(process.env.DATABASE_URL)}`,
  },
});
