-- Withdrawals (cancellation / return) as their own conversation in Polpo Admin → Communication

-- AlterTable
ALTER TABLE "Withdrawal" ADD COLUMN IF NOT EXISTS "returnMethod" TEXT;
ALTER TABLE "Withdrawal" ADD COLUMN IF NOT EXISTS "refundMethod" TEXT;
ALTER TABLE "Withdrawal" ADD COLUMN IF NOT EXISTS "refundCents" INTEGER;
ALTER TABLE "Withdrawal" ADD COLUMN IF NOT EXISTS "adminNote" TEXT;
ALTER TABLE "OrderMessage" ADD COLUMN IF NOT EXISTS "withdrawalId" TEXT;

-- Messages written about a withdrawal so far (subject "Widerruf <number>") move into its thread
UPDATE "OrderMessage" m
SET "withdrawalId" = w."id", "orderId" = NULL
FROM "Withdrawal" w
WHERE m."withdrawalId" IS NULL
  AND m."subject" = 'Widerruf ' || w."orderNumber"
  AND m."email" = lower(w."email");

-- Every withdrawal starts its thread with the customer's request
INSERT INTO "OrderMessage" ("id", "withdrawalId", "email", "direction", "subject", "body", "source", "createdAt")
SELECT 'wd_' || w."id", w."id", lower(w."email"), 'IN', 'Widerruf ' || w."orderNumber",
       concat_ws(E'\n', 'Widerruf ' || w."orderNumber",
                 CASE WHEN w."items" IS NOT NULL THEN 'Artikel: ' || w."items" END,
                 CASE WHEN w."reason" IS NOT NULL THEN 'Grund: ' || w."reason" END),
       'WEBSITE', w."receivedAt"
FROM "Withdrawal" w
WHERE NOT EXISTS (SELECT 1 FROM "OrderMessage" m WHERE m."withdrawalId" = w."id" AND m."direction" = 'IN');

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Withdrawal_email_idx" ON "Withdrawal"("email");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "OrderMessage" ADD CONSTRAINT "OrderMessage_withdrawalId_fkey" FOREIGN KEY ("withdrawalId") REFERENCES "Withdrawal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
