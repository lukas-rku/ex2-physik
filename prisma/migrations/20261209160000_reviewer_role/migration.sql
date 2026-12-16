-- CreateEnum
CREATE TYPE "ApplicationType" AS ENUM ('EDITOR', 'REVIEWER');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'REVIEWER_APPLICATION_NEW';
ALTER TYPE "NotificationType" ADD VALUE 'REVIEWER_APPLICATION_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'REVIEWER_APPLICATION_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'REVIEWER_ROLE_REVOKED';

-- AlterTable
ALTER TABLE "user" ADD COLUMN "isReviewer" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "EditorApplication" ADD COLUMN "type" "ApplicationType" NOT NULL DEFAULT 'EDITOR';

-- DropIndex
DROP INDEX "EditorApplication_userId_idx";

-- CreateIndex
CREATE INDEX "EditorApplication_userId_type_idx" ON "EditorApplication"("userId", "type");
