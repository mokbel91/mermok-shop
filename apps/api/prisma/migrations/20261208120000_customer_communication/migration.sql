-- Unified customer communication log (Polpo Admin → Communication)

-- AlterTable
ALTER TABLE "OrderMessage" ALTER COLUMN "orderId" DROP NOT NULL;
ALTER TABLE "OrderMessage" ADD COLUMN "inquiryId" TEXT;
ALTER TABLE "OrderMessage" ADD COLUMN "email" TEXT;
ALTER TABLE "OrderMessage" ADD COLUMN "subject" TEXT;
ALTER TABLE "OrderMessage" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'ADMIN';
ALTER TABLE "OrderMessage" ADD COLUMN "externalId" TEXT;

-- Backfill: existing messages belong to the order's customer
UPDATE "OrderMessage" m SET "email" = lower(o."email") FROM "OrderRequest" o WHERE m."orderId" = o."id";
UPDATE "OrderMessage" SET "email" = '' WHERE "email" IS NULL;
ALTER TABLE "OrderMessage" ALTER COLUMN "email" SET NOT NULL;

-- Existing contact-form inquiries become the first (incoming) message of their thread
INSERT INTO "OrderMessage" ("id", "inquiryId", "email", "direction", "subject", "body", "source", "createdAt")
SELECT 'inq_' || i."id", i."id", lower(i."email"), 'IN', i."topic"::text, i."message", 'WEBSITE', i."createdAt"
FROM "Inquiry" i;

-- CreateIndex
CREATE UNIQUE INDEX "OrderMessage_externalId_key" ON "OrderMessage"("externalId");
CREATE INDEX "OrderMessage_email_createdAt_idx" ON "OrderMessage"("email", "createdAt");
CREATE INDEX "Inquiry_email_idx" ON "Inquiry"("email");

-- AddForeignKey
ALTER TABLE "OrderMessage" ADD CONSTRAINT "OrderMessage_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
