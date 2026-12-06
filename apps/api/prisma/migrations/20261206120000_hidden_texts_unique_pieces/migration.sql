-- AlterTable
ALTER TABLE "TextOverride" ADD COLUMN "hidden" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "isUnique" BOOLEAN NOT NULL DEFAULT false;
