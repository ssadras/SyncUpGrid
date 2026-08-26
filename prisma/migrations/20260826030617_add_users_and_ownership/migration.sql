/*
  Warnings:

  - Added the required column `ownerId` to the `Poll` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- Seed a placeholder bootstrap admin so pre-existing polls (if any) have a
-- valid owner. scripts/seed-admin.cjs claims this exact row on next startup,
-- replacing the placeholder username/password with the real ones from
-- ADMIN_USERNAME/ADMIN_PASSWORD — the fixed id keeps any Poll.ownerId
-- references backfilled below intact through that upgrade.
INSERT INTO "User" ("id", "username", "passwordHash", "displayName", "role", "createdAt", "updatedAt")
VALUES ('bootstrap-admin-user', '__bootstrap__', '', 'Admin', 'ADMIN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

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
    "ownerId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Poll_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
-- Pre-existing polls (if any) are backfilled to the bootstrap admin above.
INSERT INTO "new_Poll" ("blockMinutes", "closed", "createdAt", "days", "endHour", "expectedCount", "id", "ownerId", "passwordHash", "publicToken", "startHour", "title", "updatedAt") SELECT "blockMinutes", "closed", "createdAt", "days", "endHour", "expectedCount", "id", 'bootstrap-admin-user', "passwordHash", "publicToken", "startHour", "title", "updatedAt" FROM "Poll";
DROP TABLE "Poll";
ALTER TABLE "new_Poll" RENAME TO "Poll";
CREATE UNIQUE INDEX "Poll_publicToken_key" ON "Poll"("publicToken");
CREATE TABLE "new_Response" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pollId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "grid" TEXT NOT NULL,
    "respondentUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Response_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "Poll" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Response_respondentUserId_fkey" FOREIGN KEY ("respondentUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Response" ("createdAt", "grid", "id", "name", "pollId", "updatedAt") SELECT "createdAt", "grid", "id", "name", "pollId", "updatedAt" FROM "Response";
DROP TABLE "Response";
ALTER TABLE "new_Response" RENAME TO "Response";
CREATE UNIQUE INDEX "Response_pollId_name_key" ON "Response"("pollId", "name");
CREATE UNIQUE INDEX "Response_pollId_respondentUserId_key" ON "Response"("pollId", "respondentUserId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
