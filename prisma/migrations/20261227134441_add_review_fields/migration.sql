-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "ratingAvg" DECIMAL(65,30) DEFAULT 0,
ADD COLUMN     "ratingCount" INTEGER NOT NULL DEFAULT 0;
