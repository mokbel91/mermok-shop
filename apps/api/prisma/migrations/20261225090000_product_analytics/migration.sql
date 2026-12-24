-- Product demand per day: aggregated counts only (no IP address, no cookie, no visitor ID)
CREATE TABLE "AnalyticsDaily" (
    "day" DATE NOT NULL,
    "productId" TEXT NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "addToCart" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AnalyticsDaily_pkey" PRIMARY KEY ("day","productId")
);

CREATE INDEX "AnalyticsDaily_productId_idx" ON "AnalyticsDaily"("productId");

ALTER TABLE "AnalyticsDaily" ADD CONSTRAINT "AnalyticsDaily_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
