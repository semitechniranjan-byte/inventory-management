-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "photo" TEXT,
ADD COLUMN     "photoUpdatedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "paid" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Payment" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'Cash',
    "note" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Payment_saleId_idx" ON "Payment"("saleId");

-- CreateIndex
CREATE INDEX "Payment_createdAt_idx" ON "Payment"("createdAt");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Existing bills: everything except "Credit" bills was paid in full at billing.
UPDATE "Sale" SET "paid" = "total" WHERE "paymentMode" <> 'Credit';
INSERT INTO "Payment" ("saleId", "amount", "mode", "createdBy", "createdAt")
SELECT "id", "total", "paymentMode", "createdBy", "createdAt" FROM "Sale" WHERE "paymentMode" <> 'Credit' AND "total" > 0;
