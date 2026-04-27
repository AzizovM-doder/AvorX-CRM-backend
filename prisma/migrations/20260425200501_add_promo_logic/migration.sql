/*
  Warnings:

  - Added the required column `value` to the `PromoCode` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "PromoType" AS ENUM ('PERCENT', 'DAYS');

-- AlterTable
ALTER TABLE "PromoCode" ADD COLUMN     "maxUses" INTEGER,
ADD COLUMN     "type" "PromoType" NOT NULL DEFAULT 'PERCENT',
ADD COLUMN     "usageCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "value" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "promoCodeId" TEXT;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_promoCodeId_fkey" FOREIGN KEY ("promoCodeId") REFERENCES "PromoCode"("id") ON DELETE SET NULL ON UPDATE CASCADE;
