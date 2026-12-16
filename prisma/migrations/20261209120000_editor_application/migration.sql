-- CreateEnum
CREATE TYPE "EditorApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'EDITOR_APPLICATION_NEW';
ALTER TYPE "NotificationType" ADD VALUE 'EDITOR_APPLICATION_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'EDITOR_APPLICATION_REJECTED';

-- CreateTable
CREATE TABLE "EditorApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "motivation" TEXT NOT NULL,
    "status" "EditorApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EditorApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EditorApplication_userId_idx" ON "EditorApplication"("userId");

-- CreateIndex
CREATE INDEX "EditorApplication_status_createdAt_idx" ON "EditorApplication"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "EditorApplication" ADD CONSTRAINT "EditorApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EditorApplication" ADD CONSTRAINT "EditorApplication_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

