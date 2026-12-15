-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN     "customerAddress" TEXT,
ADD COLUMN     "customerGstin" TEXT;

-- CreateTable
CREATE TABLE "CashClose" (
    "day" TEXT NOT NULL,
    "opening" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "counted" DECIMAL(14,2),
    "note" TEXT,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CashClose_pkey" PRIMARY KEY ("day")
);

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "customerAddress" TEXT,
ADD COLUMN     "customerGstin" TEXT;

