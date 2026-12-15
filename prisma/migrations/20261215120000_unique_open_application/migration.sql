-- AlterTable
ALTER TABLE "EditorApplication" ADD COLUMN     "isOpen" BOOLEAN DEFAULT true;

-- Decided applications are no longer open
UPDATE "EditorApplication" SET "isOpen" = NULL WHERE "status" <> 'PENDING';

-- If a user already has several pending applications of the same type, keep only the oldest one open
-- and reject the duplicates, otherwise the unique index below could not be created.
UPDATE "EditorApplication" a
SET "status" = 'REJECTED', "isOpen" = NULL
WHERE a."status" = 'PENDING'
  AND EXISTS (
    SELECT 1 FROM "EditorApplication" b
    WHERE b."userId" = a."userId"
      AND b."type" = a."type"
      AND b."status" = 'PENDING'
      AND (b."createdAt" < a."createdAt" OR (b."createdAt" = a."createdAt" AND b."id" < a."id"))
  );

-- DropIndex
DROP INDEX "EditorApplication_userId_type_idx";

-- CreateIndex
CREATE UNIQUE INDEX "EditorApplication_userId_type_isOpen_key" ON "EditorApplication"("userId", "type", "isOpen");
