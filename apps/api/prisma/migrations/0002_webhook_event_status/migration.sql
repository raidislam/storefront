-- CreateEnum
CREATE TYPE "WebhookEventStatus" AS ENUM ('PENDING', 'PROCESSED', 'SKIPPED', 'FAILED');

-- AlterTable
ALTER TABLE "WebhookEvent" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "status" "WebhookEventStatus" NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE INDEX "WebhookEvent_status_attempts_receivedAt_idx" ON "WebhookEvent"("status", "attempts", "receivedAt");
