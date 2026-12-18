-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Poll" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "publicToken" TEXT NOT NULL,
    "days" TEXT NOT NULL,
    "startHour" INTEGER NOT NULL,
    "endHour" INTEGER NOT NULL,
    "blockMinutes" INTEGER NOT NULL DEFAULT 60,
    "expectedCount" INTEGER,
    "passwordHash" TEXT,
    "closed" BOOLEAN NOT NULL DEFAULT false,
    "mode" TEXT NOT NULL DEFAULT 'WEEKLY',
    "dates" TEXT,
    "ownerId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Poll_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Poll" ("blockMinutes", "closed", "createdAt", "days", "endHour", "expectedCount", "id", "ownerId", "passwordHash", "publicToken", "startHour", "title", "updatedAt") SELECT "blockMinutes", "closed", "createdAt", "days", "endHour", "expectedCount", "id", "ownerId", "passwordHash", "publicToken", "startHour", "title", "updatedAt" FROM "Poll";
DROP TABLE "Poll";
ALTER TABLE "new_Poll" RENAME TO "Poll";
CREATE UNIQUE INDEX "Poll_publicToken_key" ON "Poll"("publicToken");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
