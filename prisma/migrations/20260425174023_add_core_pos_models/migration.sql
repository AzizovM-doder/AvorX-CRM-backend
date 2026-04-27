/*
  Warnings:

  - You are about to drop the column `type` on the `CashLog` table. All the data in the column will be lost.
  - You are about to drop the column `type` on the `PromoCode` table. All the data in the column will be lost.
  - You are about to drop the column `value` on the `PromoCode` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[transactionId]` on the table `CashLog` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `balanceAfter` to the `CashLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `transactionId` to the `CashLog` table without a default value. This is not possible if the table is not empty.
  - Made the column `idempotencyKey` on table `Transaction` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "CashLog" DROP COLUMN "type",
ADD COLUMN     "balanceAfter" DECIMAL(12,2) NOT NULL,
ADD COLUMN     "transactionId" TEXT NOT NULL,
ALTER COLUMN "amount" SET DATA TYPE DECIMAL(12,2);

-- AlterTable
ALTER TABLE "PromoCode" DROP COLUMN "type",
DROP COLUMN "value";

-- AlterTable
ALTER TABLE "Transaction" ALTER COLUMN "idempotencyKey" SET NOT NULL;

-- DropEnum
DROP TYPE "CashLogType";

-- DropEnum
DROP TYPE "PromoType";

-- CreateIndex
CREATE UNIQUE INDEX "CashLog_transactionId_key" ON "CashLog"("transactionId");

-- AddForeignKey
ALTER TABLE "CashLog" ADD CONSTRAINT "CashLog_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
