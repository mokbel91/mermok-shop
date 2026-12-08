-- Product-specific manufacturing process sections (text, image, video; visible per section).
-- "Product"."showProcess" already exists (20261208000000_product_show_process) and is reused as master switch.
-- Written defensively (IF NOT EXISTS) because the production database was changed by hand before.

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "showProcess" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProductProcessStep" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "imageUrl" TEXT,
    "videoUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductProcessStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProductProcessStepTranslation" (
    "id" TEXT NOT NULL,
    "stepId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ProductProcessStepTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProductProcessStep_productId_sort_idx" ON "ProductProcessStep"("productId", "sort");
CREATE UNIQUE INDEX IF NOT EXISTS "ProductProcessStepTranslation_stepId_locale_key" ON "ProductProcessStepTranslation"("stepId", "locale");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "ProductProcessStep" ADD CONSTRAINT "ProductProcessStep_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ProductProcessStepTranslation" ADD CONSTRAINT "ProductProcessStepTranslation_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "ProductProcessStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
